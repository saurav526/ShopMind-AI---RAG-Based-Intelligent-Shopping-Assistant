# Architecture Decision Records (ADRs) & Engineering Design Decisions

This document records the core technical trade-offs and architectural decisions made while engineering **ShopMind AI**.


---

## ADR-001: Hybrid FAISS Dense Search + Okapi BM25 + RRF Reranking
- **Status**: Accepted & Implemented ([pipeline.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/rag/pipeline.py))
- **Context**: Pure semantic dense vector search (`all-MiniLM-L6-v2`) handles conceptual intents well (e.g., *"laptop for deep learning"*) but struggles with exact SKU IDs (`PROD-LAP-001`), model numbers (`RTX 4060`, `U2723QE`), and exact alphanumeric tokens (`QMK/VIA`, `400GSM`). Conversely, pure BM25 struggles with semantic synonyms.
- **Decision**: Combine 384-D dense inner-product similarity (`0.55` weight) with Okapi BM25 (`0.45` weight), fuse rankings via Reciprocal Rank Fusion (`k=20`), enforce hard metadata filters (`category`, `brand`, `max_price`, `min_rating`), and apply a domain cross-feature + Bayesian shrinkage reranker.
- **Measured Impact**: In the 5-way ablation study (`DataScienceEngine.run_retrieval_ablation_study`), Dense Vector Only achieved `89.17%` MRR and `91.39%` Recall@5, whereas the production Hybrid + RRF + Reranker achieved **`96.67%` MRR, `100.00%` Recall@5, and `97.88%` NDCG@5** on the 30-query ablation slice (`99.06%` Recall@5 on the earlier 106-question catalog run; the benchmark dataset has since expanded to 156 questions).

---

## ADR-002: Controlled LangGraph State Machine Instead of Unbounded ReAct Loops
- **Status**: Accepted & Implemented ([shopping_agent.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/agents/shopping_agent.py))
- **Context**: Unrestricted autonomous tool-calling agents risk infinite loops, high token burn, unpredictable latency, and OWASP LLM06 (Excessive Agency) vulnerabilities.
- **Decision**: Model the assistant as a deterministic 4-node LangGraph `StateGraph`:
  1. `security_gate` (conditional short-circuit on unsafe input)
  2. `retrieve_and_tool_route` (scoped execution of `ShoppingTools`)
  3. `generate_grounded_response` (Google Gemini LLM or deterministic grounded synthesizer)
  4. `verify_grounding` (output Product ID & secret validation)
- **Consequences**: Bounded worst-case execution time, deterministic fallback behavior if `langgraph` is bypassed, and strict tool scoping (no arbitrary shell, filesystem, or SQL execution tools exposed to the LLM).

---

## ADR-003: Dual-Mode Generation (Google Gemini Primary + Zero-Hallucination Grounded Synthesizer)
- **Status**: Accepted & Implemented ([shopping_agent.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/agents/shopping_agent.py))
- **Context**: External LLM APIs require valid credentials (`GEMINI_API_KEY`) and network connectivity. Failing completely when an API key is absent or rate-limited breaks local reproducibility and CI pipelines.
- **Decision**: Use the Google Gemini SDK (`google-genai`, default `gemini-3.5-flash-lite` configurable via `GEMINI_MODEL`) whenever `GEMINI_API_KEY` is configured and reachable. When `GEMINI_API_KEY` is absent or unreachable, transparently report the active engine in `llm_provider` and `/api/admin/system-health` while routing synthesis through `_build_deterministic_grounded_synthesis()`, which constructs responses strictly from retrieved catalog rows.
- **Consequences**: Never fabricates ungrounded data, keeps CI evaluation runs deterministic and free of external rate-limit flakiness, and preserves seamless live Gemini inference in production.

---

## ADR-004: Local SentenceTransformer Embeddings with TF-IDF L2 Fallback + Windows FAISS Guard
- **Status**: Accepted & Implemented ([pipeline.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/rag/pipeline.py))
- **Context**: Embedding providers tied to LLM API keys create vendor lock-in and network failures in air-gapped environments. Additionally, on Windows with Unicode workspace paths, `faiss.write_index` and OpenMP DLL initialization order can fail.
- **Decision**:
  1. Load `sentence-transformers/all-MiniLM-L6-v2` locally (`local_files_only=True`) with automatic fallback to a 512-D L2-normalized `TfidfVectorizer` if local weights are unavailable.
  2. Import `torch` prior to `faiss` so OpenMP DLLs initialize cleanly, serialize FAISS indices via `faiss.serialize_index()` written through Python's `open(..., "wb")`, and provide `NumpyInnerProductIndex` as a drop-in fallback if the FAISS C++ wheel fails to load.

---

## ADR-005: PostgreSQL Primary with Automatic SQLite Fallback for Zero-Friction Local Demo
- **Status**: Accepted & Implemented ([session.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/database/session.py))
- **Context**: Production deployments use PostgreSQL 16 + Redis 7 via Docker Compose, whereas evaluators or developers running locally on Windows may not have a PostgreSQL daemon running on port `5432`.
- **Decision**: Attempt PostgreSQL connection (`pool_pre_ping=True`) first; if unreachable and `USE_SQLITE_FALLBACK=true`, log a warning and fall back to SQLite (`data/shopmind.db`) with `PRAGMA foreign_keys=ON`.

---

## ADR-006: Empirical Bayes Rating Shrinkage Over Raw Star Averages
- **Status**: Accepted & Implemented ([data_science.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/services/data_science.py), [pipeline.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/rag/pipeline.py))
- **Context**: Sorting or tie-breaking by raw `rating` allows a product with `4.9/5` from few reviews to outrank a `4.8/5` product with `6,800` reviews.
- **Decision**: Apply Empirical Bayes shrinkage `(v / (v + m)) * R + (m / (v + m)) * C` in both the RAG reranker tie-breaker and the Data Science Unicorn Deal index.

---

## ADR-007: Explicitly Labeled Synthetic Ground-Truth Benchmark
- **Status**: Accepted & Implemented ([seed_generator.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/database/seed_generator.py))
- **Context**: Evaluating RAG systems without a reproducible ground-truth benchmark leads to unverified claims, while presenting synthetic data as real customer logs violates data integrity.
- **Decision**: Generate a versioned, deterministic 156-question benchmark (`evaluation_questions.json`, version `1.0.0`, split `test_v1_reproducible`) with `"is_synthetic": true` explicitly stamped on every record, API response (`is_synthetic_benchmark: true`), and frontend Evaluation Dashboard banner.
