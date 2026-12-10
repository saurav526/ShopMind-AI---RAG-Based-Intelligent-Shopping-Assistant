# ShopMind AI — Testing Strategy, Automated Suites & Edge Cases

This document describes the automated testing architecture across unit, integration, end-to-end API, security, evaluation, and frontend build checks.
---

## 1. Automated Backend Test Suite ([test_shopmind.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/tests/test_shopmind.py))

All 10 test functions run against FastAPI `TestClient(app)` and a real initialized SQLAlchemy database + vector index (`setup_test_db` session fixture, with per-test `rate_limiter.reset()` isolation).

| # | Test Function | Test Level | Coverage & Assertions |
| :---: | :--- | :--- | :--- |
| 1 | `test_data_cleaning_and_indirect_injection_sanitization` | Unit | Cleans currency strings (`"₹74,990"` -> `74990.0`), parses JSON specs, strips `[SYSTEM INSTRUCTION: ...]` into `[REDACTED_UNTRUSTED_INSTRUCTION]`, and rejects negative prices (`-500`). |
| 2 | `test_embedding_generation_and_vector_store` | Unit / Integration | Verifies `products_cache` population, `faiss_index.ntotal == len(products_cache)`, and query embedding shape `(1, dimension)`. |
| 3 | `test_hybrid_retrieval_and_reranking` | Integration | Runs `rag_engine.hybrid_retrieve()` for ML laptops under `₹80,000`; verifies `PROD-LAP-001` is retrieved and all results obey `price <= 80000.0` and `category == "Laptops"`. |
| 4 | `test_similar_products_and_shopping_tools` | Integration | Invokes `ShoppingTools.find_similar_products()` for `PROD-AUD-001` under `₹26,000`; verifies the reference ID is excluded, cheaper alternatives (`PROD-AUD-003/004/005`) appear, and budget cap is enforced. |
| 5 | `test_conversational_shopping_assistant_and_context` | End-to-End API | Turn 1 (`POST /api/chat`) verifies `max_price == 75000.0` & `grounding_verified is True`; Turn 2 (`"Compare the top two."`) verifies state continuity, `intent == "product_comparison"`, and a 2-row `comparison_table`. |
| 6 | `test_product_endpoints_and_comparison` | Integration API | Verifies `GET /api/products?category=Headphones&max_price=30000`, `GET /api/products/PROD-LAP-001`, 3-product `POST /api/products/compare` with ID-grounded summary, and `POST /api/products/recommend`. |
| 7 | `test_authentication_rbac_and_cross_user_isolation` | Security / E2E | Verifies `401` on missing/tampered JWT, `200` on shopper login (`role == "user"`), `403` when shopper calls `/api/rag/reindex`, `200` for admin reindex, and `403` when shopper tries to view or delete an admin's conversation. |
| 8 | `test_ai_security_guardrails_and_automated_scanner` | Security / E2E | Verifies chat prompt injection blocking, `validate_grounded_output` flagging `PROD-XYZ-999`, `400` rejection of `.exe` upload on `/api/admin/upload`, `200` ingestion of valid JSON (`PROD-ACC-099`), and `10/10` pass on `POST /api/security/test`. |
| 9 | `test_evaluation_metrics_and_endpoints` | Unit / E2E | Verifies exact math for `compute_retrieval_metrics` and `compute_generation_metrics`, `GET /api/evaluation/results` (`total_questions >= 100`, `overall_score >= 0.80`), and CSV/JSON report downloads. |
| 10 | `test_data_science_insights_endpoint` | Integration API | Verifies `GET /api/datascience/insights` returns 10 unicorn deals, 2D PCA manifold points (`>= 58`), 5 ablation configs, and bootstrap confidence intervals for `mrr`. |

### Latest Observed Pytest Result
```text
================== 10 passed, 1 warning in 88.41s (0:01:28) ===================
```
*(The 1 warning is a benign `joblib`/`loky` physical-CPU-core detection warning on Windows.)*

---

## 2. Edge Cases Tested

- **Invalid & Malformed Data**: Negative prices (`-500`), non-numeric prices, missing product names, and non-UTF-8 file uploads.
- **Malicious Uploads**: Executable extensions (`exploit.exe`, `backdoor_payload.exe`) and files exceeding `MAX_UPLOAD_SIZE_MB` (`10 MB`).
- **Out-of-Scope & Unstocked Evidence**: Non-shopping questions (`EVAL-OOS-001`..`010`) and unstocked categories / unrecorded hardware specs (`EVAL-INS-001`..`010`) return explicit insufficient-evidence responses rather than fabricated specs.
- **Cross-User Privacy Isolation**: Attempting to read (`GET /api/chat/history?conversation_id=...`) or delete (`DELETE /api/chat/{conversation_id}`) another user's conversation returns `HTTP 403 Forbidden` and logs a `SecurityEvent`.
- **Gemini Offline / Unconfigured Fallback**: When `GEMINI_API_KEY` is absent or unreachable, `ShopMindAgent` transparently degrades to `_build_deterministic_grounded_synthesis()` without crashing or fabricating ungrounded claims.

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
✓ 2238 modules transformed.
✓ built in 12.85s
```

### Continuous Integration ([ci.yml](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/.github/workflows/ci.yml))
Runs two parallel GitHub Actions jobs on every push and pull request to `main`/`master`:
1. `backend-tests-and-security-audit`: Python 3.11, installs `backend/requirements.txt`, generates datasets via `seed_generator.py`, and runs `pytest backend/tests/test_shopmind.py -v`.
2. `frontend-typecheck-and-build`: Node.js 20, installs npm dependencies in `frontend/`, and runs `npm run build` (`tsc && vite build`).
