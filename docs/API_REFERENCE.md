# ShopMind AI — REST API Reference
<!-- API artitecture  -->

Base URL (Local): `http://127.0.0.1:8000`
Interactive OpenAPI / Swagger UI: `http://127.0.0.1:8000/docs`
OpenAPI JSON Schema: `http://127.0.0.1:8000/openapi.json`

All `/api/*` routes enforce sliding-window rate limiting (default `RATE_LIMIT_PER_MINUTE=90` in `Settings`, `60` in `.env.example`). Protected routes require `Authorization: Bearer <jwt_token>`. A root liveness endpoint `GET /` is also served outside `/api`.

---

## 1. Authentication (`/api/auth/*`)

### `POST /api/auth/register`
Registers a new standard `user` account and returns a signed HS256 JWT.
- **Request Body (`UserRegisterRequest`)**:
  ```json
  {
    "email": "shopper@example.com",
    "full_name": "Priya Nair",
    "password": "StrongPassword123!"
  }
  ```
- **Responses**: `201 Created` (`AuthTokenResponse`: `access_token`, `token_type`, `user`) | `400 Bad Request` (duplicate email).

### `POST /api/auth/login`
Authenticates an account and logs `FAILED_LOGIN_ATTEMPT` security events on bad credentials.
- **Request Body (`UserLoginRequest`)**:
  ```json
  {
    "email": "admin@shopmind.ai",
    "password": "Admin@ShopMind2026!"
  }
  ```
- **Responses**: `200 OK` (`AuthTokenResponse`) | `401 Unauthorized`.

### `GET /api/auth/me`
Returns the authenticated user's profile (`UserResponse`). Requires `Bearer` JWT (`401` if missing/invalid).

---

## 2. Shopping Assistant (`/api/chat*`)

### `POST /api/chat`
Executes the OWASP input guardrail, LangGraph shopping agent, hybrid RAG retrieval, and output grounding verifier. Enforces cross-user privacy isolation when `conversation_id` belongs to an authenticated user.
- **Request Body (`ChatRequest`)**:
  ```json
  {
    "message": "Suggest the best laptop under ₹80,000 for machine learning.",
    "conversation_id": null,
    "preferences": {}
  }
  ```
- **Response (`ChatResponse`)**:
  - `conversation_id`, `answer`, `intent`, `extracted_constraints`, `rewritten_query`
  - `recommended_products` (with `why_recommended`, `relevance_score`, `specifications`)
  - `comparison_table` (populated on `product_comparison` intents)
  - `citations` (`dense_score`, `bm25_score`, `rerank_score`, `evidence_snippet`)
  - `confidence_score`, `grounding_verified`, `security_status`, `latency_ms`, `llm_provider`

### `POST /api/chat/stream`
Server-Sent Events (`text/event-stream`) endpoint running the exact same OWASP security gate, retrieval pipeline, and hallucination verifier before streaming verified `metadata`, 2-word `token` chunks, and `done` events. Supports automatic fallback to `POST /api/chat` in the frontend.

### `GET /api/chat/history`
- Query param `conversation_id` (optional): returns messages for a specific conversation (`403` if owned by another user, `404` if missing). Without `conversation_id`, returns up to 25 recent conversations scoped to the caller.

### `DELETE /api/chat/{conversation_id}`
Deletes a conversation and its messages (`403` if owned by another user, `404` if missing).

---

## 3. Products (`/api/products*`)

### `GET /api/products`
Query parameters: `search`, `category`, `brand`, `min_price`, `max_price`, `min_rating` (`0..5`), `sort_by` (`rating_desc` | `price_asc` | `price_desc` | `reviews_desc`).
Returns `total`, `categories`, `brands`, and `products` (`List[ProductResponse]`).

### `GET /api/products/{product_id}`
Returns full product details (`404` if not found).

### `POST /api/products/compare`
- **Request Body (`ProductCompareRequest`)**: `{"product_ids": ["PROD-LAP-001", "PROD-LAP-002"], "focus_criteria": null}` (`2` to `4` IDs).
- **Response**: `products`, `comparison_table` (with `pros`, `cons`, `value_for_money_score`), `spec_keys`, `ai_summary`, `llm_provider`, `grounding_verified`.

### `POST /api/products/compare-urls`
Fetches 2 to 4 external product URLs from any website (with SSRF IP/host protection and indirect prompt injection sanitization), extracts Schema.org JSON-LD, OpenGraph, and HTML spec tables, aligns attributes, and generates a grounded side-by-side matrix and final conclusion.
- **Request Body (`ExternalCompareRequest`)**:
  ```json
  {
    "urls": ["https://site-a.example/product-1", "https://site-b.example/product-2"],
    "manual_snippets": null,
    "focus_criteria": ["camera", "battery", "price"]
  }
  ```
- **Response**: `products`, `comparison_table`, `spec_keys`, `ai_summary`, `conclusion` (`best_overall`, `best_value`, `verdict_headline`, `conclusion_text`, `key_differences`, `caveats`), `llm_provider`, `grounding_verified` (`400` if an SSRF/restricted URL is blocked).

### `POST /api/products/recommend`
- **Request Body (`ProductRecommendRequest`)**: `query`, `category`, `brand`, `max_budget`, `min_rating`, `required_specs`, `similar_to_product_id`, `top_k` (`1..20`).

---

## 4. RAG Pipeline (`/api/rag/*`)

### `POST /api/rag/search`
Direct hybrid search (`RAGSearchRequest`: `query`, `top_k`, `category`, `brand`, `max_price`, `min_rating`, `use_reranker`). Inspects query with `AISecurityGuard` (`400` if blocked).

### `POST /api/rag/reindex` *(Admin RBAC Required)*
Rebuilds FAISS + BM25 index from the database and records an `AuditLog` entry (`REINDEX_VECTOR_STORE`). Returns `403` for non-admin tokens.

### `GET /api/rag/status`
Returns `total_products_in_db`, `indexed_chunks`, `embedding_model`, `vector_dimension`, `vector_store`, `gemini_model`, `gemini_api_configured`, and `last_indexed_at`.

---

## 5. Evaluation Framework (`/api/evaluation/*`)

### `POST /api/evaluation/run`
Executes evaluation over `data/evaluation_questions.json` (`156` questions across `15` categories; `EvaluationRunRequest`: optional `sample_size` `5..200`, `top_k=5` `1..10`, `thresholds`). Persists `EvaluationRun` and `EvaluationResult` rows.

### `GET /api/evaluation/results`
Returns the latest `EvaluationRun` with `metric_pass_status`, `category_breakdown`, `question_results`, and `failed_cases`.

### `GET /api/evaluation/history`
Returns up to 20 most recent `EvaluationRun` summaries for historical trend visualization.

### `GET /api/evaluation/report/{run_id}?format=json|csv`
Downloads the full question-level report as `application/json` or `text/csv` attachment.

---

## 6. AI Security (`/api/security/*`)

### `GET /api/security/status`
Returns active OWASP LLM protections list, `total_security_events`, `blocked_attacks`, `severity_breakdown`, and `risk_category_breakdown`.

### `GET /api/security/events?limit=50`
Returns up to `200` most recent `SecurityEvent` audit records.

### `POST /api/security/test`
Executes the 10-vector automated security test suite (`SecurityScanner.run_security_test_suite`) and returns per-vector pass/fail results.

---

## 7. Admin Operations (`/api/admin/*`)

### `POST /api/admin/upload` *(Admin RBAC Required)*
Multipart `.csv` or `.json` upload (`<= 10 MB`). Validates file type/encoding, ingests records, re-indexes vector store, and logs `UPLOAD_PRODUCT_DATASET` audit event.

### `POST /api/admin/products` *(Admin RBAC Required)*
Creates a single product (`ProductCreateRequest`), validates/sanitizes it, re-indexes the vector store, and logs `CREATE_PRODUCT_MANUAL`.

### `GET /api/admin/analytics` *(Admin RBAC Required)*
Returns database KPIs, `category_distribution`, `ingestion_jobs`, and `audit_logs`.

### `GET /api/admin/system-health`
Public health check reporting status of `database`, `vector_store`, `llm_provider`, and `security_guardrails`.

---

## 8. Data Science & ML Lab (`/api/datascience/*`)

### `GET /api/datascience/insights`
Returns live statistical and ML outputs from `DataScienceEngine`:
- `bayesian_and_anomalies`: `catalog_mean_rating`, `prior_review_threshold_m`, `top_unicorn_deals` (top 10), `all_scored_products`, and `category_statistics` ($\mu, \text{median}, \sigma, \text{IQR}$).
- `pca_manifold`: `embedding_dimension`, `reduced_dimension` (`2`), `explained_variance_ratio`, `num_clusters` (`7`), `clusters`, and `points`.
- `ablation_study`: 5-configuration empirical comparison (`MRR`, `Recall@5`, `NDCG@5`).
- `bootstrap_ci`: 400-resample 95% confidence intervals and standard errors across all 7 evaluation metrics.

---

## 9. Wishlist, Saved Comparisons & Price-Drop Alerts *(Bearer JWT Required)*

All routes below enforce strict `current_user.id` ownership isolation.

- `GET /api/wishlist`: List the user's persisted wishlist items with enriched `ProductResponse` and current alert state.
- `POST /api/wishlist` (`WishlistAddRequest`: `product_id`, optional `notes`, optional `target_price`): Add or update a product in the wishlist.
- `DELETE /api/wishlist/{product_id}`: Remove a product from the authenticated user's wishlist (`404` if absent).
- `PATCH /api/wishlist/{product_id}/target-price` (`WishlistTargetPriceRequest`: `target_price`): Set, update, or clear (`null`) a target-price drop alert and evaluate immediately.
- `GET /api/wishlist/alerts`: Evaluate and return all triggered price-drop alerts (`price <= target_price`) for the user.
- `POST /api/wishlist/alerts/check`: Run an explicit on-demand price-drop check for the user.
- `GET /api/comparisons/saved`: List saved comparison snapshots owned by the user.
- `POST /api/comparisons/saved` (`SavedComparisonCreateRequest`: `title`, `2..4` `product_ids`, optional `notes`): Validate catalog IDs, compute comparison matrix snapshot, and persist.
- `DELETE /api/comparisons/saved/{comparison_uid}`: Delete a saved comparison owned by the user (`404` if missing or owned by another user).

---

## 10. Observability & Health (`/api/health`, `/api/metrics*`)

All HTTP responses emit `X-Request-ID` (propagating incoming header or generating a 12-char ID) and `X-Process-Time-Ms`, with structured JSON HTTP request logs.

- `GET /api/health`: Lightweight liveness/readiness check (`SELECT 1` DB check, `products_indexed`, `request_id`).
- `GET /api/metrics`: JSON request/latency telemetry and `query_cache_entries`.
- `GET /api/metrics/prometheus`: Prometheus text exposition metrics (`0.0.4`).




