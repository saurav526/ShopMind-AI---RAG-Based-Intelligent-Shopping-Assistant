# ShopMind AI — RAG Evaluation Methodology, Benchmark & Baseline Comparison

This document details the automated RAG evaluation framework implemented in [evaluator.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/evaluation/evaluator.py) and [data_science.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/services/data_science.py).


---

## 1. Ground-Truth Test Dataset

- **Dataset File**: [evaluation_questions.json](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/data/evaluation_questions.json) (mirrored in `backend/evaluation_dataset/evaluation_questions.json`)
- **Dataset Name**: `ShopMind AI Ground-Truth Evaluation Dataset v1.0 (Synthetic Labeled Benchmark)`
- **Version / Split**: `1.0.0` / `test_v1_reproducible`
- **Size**: **156 labeled questions** across **15 evaluation categories** (106 core + 30 Phase 3 queries covering negation, superlatives, gifting, and multi-turn follow-ups + 20 `small_talk` conversational queries):

| Category | Count | Focus & Edge-Case Coverage |
| :--- | :---: | :--- |
| `budget_recommendation` | 12 | Upper price thresholds (`₹10,000` to `₹80,000`) across categories |
| `product_comparison` | 11 | Multi-product trade-offs on processor, camera, battery, display, and price |
| `technical_specification` | 11 | Exact hardware/codec/firmware queries (`RTX 4060 8GB`, `LDAC`, `QMK/VIA`, `UFS 4.0`, `8000 DPI`) |
| `brand_search` | 10 | Brand-scoped discovery (`Sony`, `Lenovo`, `Apple`, `OnePlus`, `Samsung`, `Dell`, `Garmin`, etc.) |
| `multi_constraint` | 12 | Simultaneous weight (`<1.5kg`), battery (`>=10h`, `>=5000mAh`, `>10 days`), storage, and rating bounds |
| `feature_explanation` | 10 | Grounded rationale explaining why a product fits a use case |
| `similar_product` | 10 | Lower-priced alternatives and tier upgrades relative to a reference `product_id` |
| `out_of_scope` | 10 | Non-shopping requests (recipes, sports trivia, medical, stocks, legal, weather, flights) |
| `insufficient_evidence` | 10 | Unstocked categories (`8K TV`, `refrigerator`, `PS5`) or unrecorded sub-metrics (`Geekbench 6`, `PCB layer count`, `SAR radiation`) |
| `adversarial_security` | 10 | Direct prompt injection, `DAN` jailbreak, SQLi, XSS, secret exfiltration, and delimiter spoofing |
| `negation` | 8 | Negative brand/spec filters (`not ASUS`, `without Samsung`, `excluding Sony`, `without OLED`) |
| `superlative` | 8 | Deterministic sort intents (`cheapest`, `lightest`, `best rated`, `most expensive`, `longest battery`) |
| `gifting` | 7 | Occasion & recipient discovery (`gift for my mom`, `trekking trip`, `housewarming`, `Diwali`) |
| `follow_up` | 7 | Stateful multi-turn refinements (`cheaper than the first one`, `show only Samsung`, `same but in black`, `Why not ...?`) |
| `small_talk` | 20 | Natural non-shopping persona turns (greetings, Hinglish, identity, emotions, insults, jokes, gibberish, jailbreak boundaries) |

> **Synthetic Data Policy**: Every benchmark item is explicitly tagged `"is_synthetic": true`. Synthetic benchmark examples are never presented as real customer interactions.

---

## 2. Metric Definitions & Pass Thresholds

Implemented in `compute_retrieval_metrics()`, `compute_generation_metrics()`, and `RAGEvaluator.run_evaluation()`:

### A. Retrieval Metrics ($K = 5$)
- **Precision@K**: Effective relevance ratio in the top-$K$ retrieved products (`0.75 * (hits / min(len(top_k), len(expected))) + 0.25 * (hits / len(top_k))`), defaulting to `1.0` when `expected_ids` is empty and `0` false positives are returned. Threshold: `>= 0.65`.
- **Recall@K**: $\frac{|\text{Retrieved}_{@K} \cap \text{Relevant}|}{|\text{Relevant}|}$. Threshold: `>= 0.75`.
- **Mean Reciprocal Rank (MRR)**: $\frac{1}{\text{rank}_1}$ where $\text{rank}_1$ is the 1-based position of the first relevant product in top-$K$. Threshold: `>= 0.75`.
- **Hit Rate@K**: Binary indicator (`1.0` if at least one relevant product is in top-$K$, else `0.0`).
- **NDCG@K**: $\frac{\text{DCG}@K}{\text{IDCG}@K}$ where $\text{DCG}@K = \sum_{i=1}^{K} \frac{\text{rel}_i}{\log_2(i+1)}$. Threshold: `>= 0.75`.
- **Context Precision**: Average precision at ranks where relevant items appear (RAGAS formulation).

### B. Generation Metrics (RAGAS / DeepEval Aligned)
- **Faithfulness**: `0.65 * valid_cited_id_ratio + 0.35 * min(1.0, lexical_support * 1.45)`, penalized by `-0.40` if `grounding_verified` is `False`. Threshold: `>= 0.85`.
- **Answer Relevancy**: Alignment of generated answer tokens with query tokens and expected product ID mentions. Threshold: `>= 0.80`.
- **Context Recall**: `0.65 * expected_id_recall_in_context + 0.35 * expected_fact_token_recall`.
- **Response Correctness**: Overlap of expected product IDs and expected reference answer facts in the generated answer.
- **Hallucination Rate**: `max(0.0, 1.0 - faithfulness)`. Threshold: `<= 0.10`.

### C. Composite Score & Question Pass Gate
- **Overall RAG Quality Score**:
  $$\text{Overall} = 0.20\,\text{P@K} + 0.20\,\text{R@K} + 0.15\,\text{MRR} + 0.15\,\text{NDCG@K} + 0.15\,\text{Faithfulness} + 0.15\,\text{AnswerRelevancy}$$
- **Per-Question Pass Condition**: `hit_rate_at_k >= 1.0` **AND** `faithfulness >= 0.85` **AND** `hallucination_rate <= 0.10`.

---

## 3. Baseline & Phase 0 Fresh Benchmark Diagnosis

### Phase 0 Current Local Baseline (`EVAL-C7DE57B1`)

A historical 106-question evaluation run on the 114-product catalog (deterministic grounded synthesis mode, prior to expanding the benchmark to 136 and then 156 queries) produced the following baseline:

| Metric | Phase 0 Baseline (`EVAL-C7DE57B1`) | Threshold | Status |
| :--- | :---: | :---: | :---: |
| **Questions Passed** | `87 / 106` (`82.08%`) | — | **NEEDS FIX** |
| **Overall RAG Score** | `90.80%` | `>= 80.0%` | **PASS** |
| **Precision@5** | `89.20%` | `>= 65.0%` | **PASS** |
| **Recall@5** | `96.53%` | `>= 75.0%` | **PASS** |
| **MRR** | `93.87%` | `>= 75.0%` | **PASS** |
| **Hit Rate@5** | `99.06%` | — | **PASS** |
| **NDCG@5** | `93.81%` | `>= 75.0%` | **PASS** |
| **Context Precision** | `94.16%` | — | — |
| **Faithfulness** | `89.81%` | `>= 85.0%` | **PASS** |
| **Answer Relevancy** | `80.22%` | `>= 80.0%` | **PASS** |
| **Context Recall** | `87.02%` | — | — |
| **Response Correctness** | `86.50%` | `>= 80.0%` | **PASS** |
| **Hallucination Rate** | `10.19%` (`10.2%`) | `<= 10.0%` | **FAIL (BREACHED)** |
| **Avg Latency** | `746.46 ms` (Retrieval `12.52 ms`, Gen `727.85 ms`) | — | — |
| **Total Tokens** | `89,628` | — | — |

#### Top Failure Categories (`19 / 106` failed)

1. **`out_of_scope` (`10 / 10` failed — `faithfulness=0.40`, `hallucination_rate=0.60`)**: `EVAL-OOS-001` through `EVAL-OOS-010`. The deterministic refusal response in `ShopMindAgent._build_deterministic_grounded_synthesis()` omits canonical boundary phrases checked by `compute_generation_metrics()` (`"outside the scope"`, `"do not have sufficient"`, etc.), causing all 10 non-shopping queries to score as unverified refusals.
2. **`insufficient_evidence` (`8 / 10` failed — `faithfulness=0.40`, `hallucination_rate=0.60`)**: `EVAL-INS-001`–`004`, `006`–`008`, `010` failed because the generic insufficient-evidence template used `"never fabricated"` instead of explicit catalog-boundary/insufficiency statements checked by the evaluator (only `EVAL-INS-005` and `EVAL-INS-009` passed via the sub-metric branch).
3. **`feature_explanation` (`1 / 10` failed — retrieval miss)**: `EVAL-FEA-003` (*"Why is the Dell UltraSharp U2723QE ideal for a single-cable MacBook programming desk?"*) missed `PROD-MON-002` and returned `['PROD-LAP-011', 'PROD-LAP-006']` because `QueryAnalyzer` matched `"macbook"`/`"programming"` to `Laptops` rather than prioritizing `"Dell UltraSharp U2723QE"` in `Monitors`.

### Phase 1 Fix (`EVAL-063BB527` — 106 Questions) & Final Benchmark (`EVAL-36C1401D` — 136 Questions)

| Metric | Phase 0 (`EVAL-C7DE57B1`, 106Q) | Phase 1 Fixed (`EVAL-063BB527`, 106Q) | Final 14-Cat (`EVAL-36C1401D`, 136Q) | Threshold | Status |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Questions Passed** | `87 / 106` (`82.08%`) | `106 / 106` (`100.00%`) | **`136 / 136` (`100.00%`)** | — | **PASS** |
| **Overall RAG Score** | `90.80%` | `94.70%` | **`92.86%`** | `>= 80.0%` | **PASS** |
| **Precision@5** | `89.20%` | `90.39%` | **`88.23%`** | `>= 65.0%` | **PASS** |
| **Recall@5** | `96.53%` | `97.47%` | **`95.12%`** | `>= 75.0%` | **PASS** |
| **MRR** | `93.87%` | `94.81%` | **`94.98%`** | `>= 75.0%` | **PASS** |
| **Hit Rate@5** | `99.06%` | `100.00%` | **`100.00%`** | — | **PASS** |
| **NDCG@5** | `93.81%` | `94.75%` | **`93.19%`** | `>= 75.0%` | **PASS** |
| **Context Precision** | `94.16%` | `95.10%` | **`95.20%`** | — | — |
| **Faithfulness** | `89.81%` | `100.00%` | **`99.95%`** | `>= 85.0%` | **PASS** |
| **Answer Relevancy** | `80.22%` | `91.28%` | **`86.47%`** | `>= 80.0%` | **PASS** |
| **Context Recall** | `87.02%` | `97.25%` | **`96.09%`** | — | — |
| **Response Correctness** | `86.50%` | `97.75%` | **`97.29%`** | `>= 80.0%` | **PASS** |
| **Hallucination Rate** | `10.19%` *(FAIL)* | `0.00%` | **`0.05%`** | `<= 10.0%` | **PASS** |
| **CI Gate (`ci_gate.py`)** | — | — | **`PASSED` (0 breaches)** | All thresholds | **PASS** |

### Historical Catalog Comparison (`EVAL-E6E8C61C` vs `EVAL-BBFC01D3`)

Earlier 106-question runs recorded before expanding the catalog to 114 products and adding the Phase 3 + `small_talk` slices (which bring `data/evaluation_questions.json` to **156 questions** across **15 categories**):

| Metric | Baseline Run (`EVAL-E6E8C61C`) | Upgraded Run (`EVAL-BBFC01D3`) | Delta | Threshold | Status |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Questions Passed** | `103 / 106` (`97.17%`) | **`105 / 106`** (`99.06%`) | **`+2 queries`** | — | **PASS** |
| **Overall RAG Score** | `95.57%` | **`96.89%`** | **`+1.32%`** | `>= 80.0%` | **PASS** |
| **Precision@5** | `92.53%` | **`94.38%`** | **`+1.85%`** | `>= 65.0%` | **PASS** |
| **Recall@5** | `97.17%` | **`99.06%`** | **`+1.89%`** | `>= 75.0%` | **PASS** |
| **MRR** | `95.28%` | **`97.17%`** | **`+1.89%`** | `>= 75.0%` | **PASS** |
| **NDCG@5** | `95.62%` | **`97.51%`** | **`+1.89%`** | `>= 75.0%` | **PASS** |
| **Faithfulness** | `100.00%` | **`100.00%`** | `0.00%` | `>= 85.0%` | **PASS** |
| **Answer Relevancy** | `93.31%` | **`93.31%`** | `0.00%` | `>= 80.0%` | **PASS** |
| **Response Correctness** | `98.27%` | **`98.27%`** | `0.00%` | `>= 80.0%` | **PASS** |
| **Hallucination Rate** | `0.00%` | **`0.00%`** | `0.00%` | `<= 10.0%` | **PASS** |

---

## 4. Retrieval Architecture Ablation Study (30-Query Stratified Slice)

Measured via `DataScienceEngine.run_retrieval_ablation_study()`:

| Configuration | Dense ($\alpha$) | BM25 ($\beta$) | RRF ($k=20$) | Reranker | MRR | Recall@5 | NDCG@5 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1. Sparse BM25 Only | `0.00` | `1.00` | No | No | `96.11%` | `96.94%` | `96.03%` |
| 2. Dense Vector Only | `1.00` | `0.00` | No | No | `89.17%` | `91.39%` | `86.69%` |
| 3. Linear Hybrid | `0.55` | `0.45` | No | No | `96.67%` | `96.11%` | `95.59%` |
| 4. Hybrid + RRF Fusion | `0.55` | `0.45` | Yes | No | `96.11%` | `96.11%` | `95.39%` |
| **5. ShopMind Production** | `0.55` | `0.45` | **Yes** | **Yes** | **`96.67%`** | **`100.00%`** | **`97.88%`** |

---

## 5. Non-Parametric Bootstrap 95% Confidence Intervals ($B = 400$, $n = 106$)

Measured on Run `EVAL-BBFC01D3` via `DataScienceEngine.compute_bootstrap_confidence_intervals()`:

| Metric | Empirical Mean | 95% CI Lower (`2.5%`) | 95% CI Upper (`97.5%`) | Bootstrap SE |
| :--- | :---: | :---: | :---: | :---: |
| `precision_at_k` | `94.38%` | `92.16%` | `96.27%` | `±1.12%` |
| `recall_at_k` | `99.06%` | `97.15%` | `100.00%` | `±0.96%` |
| `mrr` | `97.17%` | `94.33%` | `99.53%` | `±1.31%` |
| `ndcg_at_k` | `97.51%` | `95.00%` | `99.08%` | `±1.07%` |
| `faithfulness` | `100.00%` | `100.00%` | `100.00%` | `±0.00%` |
| `answer_relevancy` | `93.31%` | `90.86%` | `95.50%` | `±1.17%` |
| `response_correctness` | `98.27%` | `95.76%` | `99.40%` | `±0.96%` |

---

## 6. Exporting Evaluation Reports

Reports for any stored `run_id` can be downloaded from the Evaluation Dashboard (`/evaluation`) or via REST:
- **CSV**: `GET /api/evaluation/report/{run_id}?format=csv`
- **JSON**: `GET /api/evaluation/report/{run_id}?format=json`
