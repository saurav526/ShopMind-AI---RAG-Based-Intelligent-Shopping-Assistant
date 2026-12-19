# ShopMind AI — Testing Strategy, Automated Suites & Edge Cases

This document describes the automated testing architecture across unit, integration, end-to-end API, security, evaluation, and frontend build checks.
---

## 1. Automated Backend Test Suites (66 Tests Across 2 Modules)

All **66 tests** across [test_shopmind.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/tests/test_shopmind.py) (`21` tests) and [test_edge_cases_and_features.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/tests/test_edge_cases_and_features.py) (`45` tests) run against FastAPI `TestClient(app)` and an initialized SQLAlchemy database + vector index (`setup_test_db` fixture with per-test `rate_limiter.reset()` isolation).

| # | Test Function | Test Level | Coverage & Assertions |
| :---: | :--- | :--- | :--- |
| 1 | `test_data_cleaning_and_indirect_injection_sanitization` | Unit | Cleans currency strings (`"₹74,990"` -> `74990.0`), strips `[SYSTEM INSTRUCTION: ...]` into `[REDACTED_UNTRUSTED_INSTRUCTION]`, rejects negative prices (`-500`). |
| 2 | `test_embedding_generation_and_vector_store` | Unit / Integration | Verifies `products_cache` population, `faiss_index.ntotal == len(products_cache)`, and query embedding shape `(1, dimension)`. |
| 3 | `test_hybrid_retrieval_and_reranking` | Integration | Runs `rag_engine.hybrid_retrieve()` for ML laptops under `₹80,000`; verifies `PROD-LAP-001` is retrieved under `price <= 80000.0`. |
| 4 | `test_similar_products_and_shopping_tools` | Integration | Invokes `ShoppingTools.find_similar_products()` for `PROD-AUD-001` under `₹26,000`; verifies exclusion of reference ID and budget cap. |
| 5 | `test_conversational_shopping_assistant_and_context` | End-to-End API | Turn 1 verifies `max_price == 75000.0` & `grounding_verified is True`; Turn 2 (`"Compare the top two."`) verifies state continuity and 2-row comparison table. |
| 6 | `test_product_endpoints_and_comparison` | Integration API | Verifies `/api/products` filters, 3-product `/api/products/compare`, and `/api/products/recommend`. |
| 7 | `test_authentication_rbac_and_cross_user_isolation` | Security / E2E | Verifies `401` on invalid JWT, `403` for shopper on `/api/rag/reindex`, `200` for admin, and `403` cross-user conversation isolation. |
| 8 | `test_ai_security_guardrails_and_automated_scanner` | Security / E2E | Verifies prompt injection blocking, unverified `PROD-XYZ-999` flagging, `.exe` upload rejection (`400`), valid JSON ingestion (`200`), and `10/10` on `/api/security/test`. |
| 9 | `test_evaluation_metrics_and_endpoints` | Unit / E2E | Verifies retrieval/generation metric formulas, `/api/evaluation/results` (`total_questions >= 100`), and CSV/JSON exports. |
| 10 | `test_data_science_insights_endpoint` | Integration API | Verifies `/api/datascience/insights` (10 unicorn deals, 2D PCA manifold, 5 ablation configs, bootstrap 95% CIs). |
| 11 | `test_external_url_comparison_and_ssrf_protection` | Integration / Security | Verifies SSRF blocking, HTML/JSON-LD extraction, injection sanitization, and `/api/products/compare-urls`. |
| 12 | `test_negation_filtering` | Integration | Verifies `not ASUS`, `without Samsung`, and `without OLED` post-RRF hard exclusions. |
| 13 | `test_superlative_sorting` | Integration | Verifies `cheapest phone`, `best rated headphones`, and `lightest laptop` deterministic sorting. |
| 14 | `test_category_relevance_gating` | Integration | Verifies `best air fryer` resolves `Utensils` (never `Shoes`) and named-product anchoring for `PROD-MON-002`. |
| 15 | `test_out_of_scope_and_insufficient_evidence_hallucination_guard` | Evaluation / Safety | Verifies boundary refusal responses achieve `faithfulness == 1.0` and `hallucination_rate == 0.0`. |
| 16 | `test_streaming_chat_sse_endpoint` | Integration / SSE | Verifies `POST /api/chat/stream` emits `metadata`, `token`, and `done` events in `text/event-stream`. |
| 17 | `test_gift_and_occasion_mode` | E2E API | Verifies `"gift for my mom under 3000"` and `"something for a trekking trip"` grouped gift recommendations. |
| 18 | `test_wishlist_and_saved_comparisons` | Auth / CRUD / RBAC | Verifies anonymous rejection, persisted wishlist CRUD, saved comparisons CRUD, and cross-user isolation (`404`). |
| 19 | `test_price_drop_alerts_and_background_check` | Integration / Alerts | Verifies `PATCH /api/wishlist/{id}/target-price`, `check_price_drop_alerts()`, and `GET /api/wishlist/alerts`. |
| 20 | `test_why_not_this_explainability` | Multi-Turn / E2E | Verifies `"Why not Apple MacBook Air 13?"` cites real budget exclusion (`PROD-LAP-004`, `₹70,000` cap). |
| 21 | `test_multi_turn_followups` | Multi-Turn / E2E | Verifies `"cheaper than the first one"`, `"show only Samsung"`, and `"same but in black"` with stored `active_constraints`. |
| 22–66 | `test_edge_cases_and_features.py` (`45` tests) | Unit / Integration / E2E | Covers empty/whitespace queries (`422` + analyzer safety), `>2000`-char queries, `$`/`€`/`£` FX conversions, unknown brands, multi-brand negations, superlative tie-breakers, category switches, SSE security/isolation, wishlist upserts, price-drop mutations, CI gate logic (`evaluate_thresholds`), `/api/health` + `X-Request-ID` logging, catalog overview, cold-start predefined prompts, and all 12 `small_talk` sub-types (including Hinglish and logged-in vs. guest identity), plus verifying the 156-question dataset (`20` `small_talk` questions). |

### Historical Recorded Pytest & CI Gate Snapshot (Prior to 19-Test Small-Talk Expansion)
```text
47 passed, 2 warnings in 197.37s (0:03:17)
[CI Eval Gate] Run EVAL-EDFF0C9D: 136/136 passed | Overall=0.9286 | P@5=0.8823 | R@5=0.9512 | MRR=0.9498 | NDCG=0.9319 | Faithfulness=0.9995 | AnswerRel=0.8647 | Hallucination=0.0005
[CI Eval Gate] PASSED all configured evaluation thresholds.
```
Run the current full suite anytime with:
```powershell
$env:PYTHONPATH="backend"
python -m pytest backend/tests -v
python -m app.evaluation.ci_gate
```

---

## 2. Edge Cases Tested

- **Empty, Whitespace & Oversized Queries**: Blank/whitespace strings rejected with `HTTP 422` via Pydantic field validators; queries over 2,000 chars rejected at REST boundary and handled safely in retrieval.
- **Non-INR Currency & Unknown Brands**: `$` (USD), `€` (EUR), and `£` (GBP) budget expressions convert to approximate INR caps cleanly (`input_currency` tracked); unknown brands stay strictly grounded without fabricating IDs.
- **Invalid & Malformed Data**: Negative prices (`-500`), non-numeric prices, duplicate comparison IDs (`400`), and non-UTF-8 uploads.
- **Malicious Uploads**: Executable extensions (`exploit.exe`, `backdoor_payload.exe`) and files exceeding `MAX_UPLOAD_SIZE_MB` (`10 MB`).
- **Out-of-Scope & Unstocked Evidence**: Non-shopping questions (`EVAL-OOS-001`..`010`) and unstocked categories / unrecorded hardware specs (`EVAL-INS-001`..`010`) return explicit insufficient-evidence responses (`0.0%` hallucination rate), alongside `20` `small_talk` persona queries (`test_evaluation_dataset_contains_20_small_talk_questions`).
- **Cross-User Privacy Isolation**: Unauthorized access to private conversations, SSE streams, wishlists, or saved comparisons is blocked (`403`/`404`) and logged to `SecurityEvent`.
- **Gemini Offline / Unconfigured Fallback**: When `GEMINI_API_KEY` is absent or unreachable, `ShopMindAgent` degrades to `_build_deterministic_grounded_synthesis()` without fabricating ungrounded claims.

---

## 3. Frontend & CI Verification

### Frontend TypeScript & Vite Production Build
```powershell
cd frontend
npm.cmd run build
```
Observed output:
```text
> shopmind-ai-frontend@1.0.0 build
> tsc && vite build
✓ 2241 modules transformed.
✓ built in 18.63s
```

### Continuous Integration ([ci.yml](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/.github/workflows/ci.yml))
Runs two parallel GitHub Actions jobs on every push and pull request to `main`/`master`:
1. `backend-tests-and-security-audit`: Python 3.11, installs `backend/requirements.txt`, generates datasets via `seed_generator.py`, executes `pytest backend/tests -v`, and enforces evaluation thresholds via `python -m app.evaluation.ci_gate` (fails CI if any metric breaches threshold).
2. `frontend-typecheck-and-build`: Node.js 20, installs npm dependencies in `frontend/`, and runs `npm run build` (`tsc && vite build`).
