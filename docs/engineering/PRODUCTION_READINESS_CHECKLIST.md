# Production Readiness Checklist & Hardening Guide

This checklist audits **ShopMind AI** for real-world public production deployment, separating controls **already implemented in code** from **deployment & infrastructure actions required before going live**.

---

## 1. Controls Already Implemented in Codebase

- **Typed Configuration & Secret Hygiene**: `Settings` (`pydantic-settings`) loads secrets from `.env`/env vars; `SensitiveLogFilter` redacts Gemini keys, `sk-*` keys, `Bearer` tokens, and JSON password/secret fields from logs.
- **Password Hashing & JWT Auth**: `bcrypt` salted hashing + `HS256` JWTs with expiration (`ACCESS_TOKEN_EXPIRE_MINUTES`) and `user`/`admin` RBAC (`get_current_user`, `get_admin_user`).
- **OWASP LLM Top 10 Guardrails**: Input prompt injection/SQLi/XSS/tool-probe blocking, untrusted document sanitization, `<UNTRUSTED_PRODUCT_EVIDENCE>` isolation, output Product ID verification, and `2000`-char payload caps.
- **SSRF Protection**: `validate_external_url()` blocks `localhost`, `metadata.google.internal`, private/loopback/link-local IPs, DNS-rebinding targets, and redirect loops on `/api/products/compare-urls`.
- **Resilient Fallbacks**: Google Gemini API automatically falls back to deterministic grounded synthesis; SentenceTransformers falls back to 512-D L2 TF-IDF; FAISS falls back to `NumpyInnerProductIndex`; Redis rate limiter falls back to in-memory sliding windows.
- **Observability & CI Quality Gates**: `X-Request-ID`, `X-Process-Time-Ms`, structured JSON logs, `/api/health`, `/api/metrics`, `/api/metrics/prometheus`, 66 `pytest` tests, and `ci_gate.py`.

---

## 2. Mandatory Actions Before Public Production Launch

> [!IMPORTANT]
> Do **not** expose the default development configuration to the public internet without completing every item below.

### A. Secrets, Auth & Seeded Accounts
- [ ] **Replace `SECRET_KEY`**: `config.py` and `.env.example` contain placeholder development keys. Generate a 64+ character cryptographic secret (e.g., `python -c "import secrets; print(secrets.token_hex(32))"`) and inject via your secret manager.
- [ ] **Update `docker-compose.yml` `env_file`**: `docker-compose.yml` currently references `.env.example`. Point production deployments to a git-ignored `.env` or orchestrator secret injection.
- [ ] **Rotate / Disable Demo Passwords**: `initialize_system()` in `main.py` seeds `admin@shopmind.ai` (`Admin@ShopMind2026!`) and `demo@shopmind.ai` (`Shopper@2026!`) when absent. Immediately rotate the admin password and disable or remove demo accounts in production.
- [ ] **Restrict CORS (`ALLOWED_ORIGINS`)**: Set `ALLOWED_ORIGINS` strictly to your production domain(s) (never `*` with `allow_credentials=True`).

### B. Database, Persistence & Migrations
- [ ] **Disable SQLite Fallback**: Set `USE_SQLITE_FALLBACK=false` so failed PostgreSQL connections fail readiness probes loudly instead of writing to ephemeral container-local SQLite.
- [ ] **Run Alembic Migrations Explicitly**: Execute `cd backend && alembic upgrade head` as a pre-deploy job to apply `0001_initial_schema` and `0002_wishlist_saved_cmp`.
- [ ] **Persist `data/vector_index/`**: Mount a persistent volume on `/app/data/vector_index` (or rebuild via `initialize_system` on boot) and configure automated PostgreSQL backups (`pg_dump` / managed snapshots).

### C. Container Networking & Frontend API Routing
- [ ] **Configure Nginx `/api` Reverse Proxy (or `VITE_API_BASE_URL`)**:
  - In [api.ts](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/services/api.ts), when `window.location.port` is `5173` or `4173` (such as `docker-compose.yml` mapping `5173:80`), the SPA calls relative `/api`. Without `VITE_API_BASE_URL` or an Nginx `proxy_pass http://backend:8000/api;` rule in [frontend/Dockerfile](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/Dockerfile), Nginx static serving returns `404` for `/api/*` and SPA sub-routes (`/assistant`, `/explorer`, etc. need `try_files $uri /index.html;`).
  - Add a production reverse proxy (TLS-terminating Nginx/Caddy/ALB) routing `/api/*` to `backend:8000` (with proxy buffering disabled for `POST /api/chat/stream` SSE) and `/*` to the React SPA with `index.html` fallback.

### D. Horizontal Scaling Constraints
- [ ] **Single-Replica vs. Multi-Replica Awareness**:
  - `RateLimiter` uses Redis (`REDIS_URL`) when available — **safe across replicas**.
  - `QueryCache` (`core/cache.py`), `MetricsRegistry` (`core/metrics.py`), and `rag_engine.faiss_index` (`pipeline.py`) are **in-memory per worker**. If scaling to multiple backend replicas:
    - Route admin re-index calls or trigger restart/rolling reload across replicas so all instances refresh `products_cache` and `faiss_index`.
    - Move `QueryCache` to Redis if strict cross-replica cache invalidation is required.
  - `_price_drop_background_loop()` runs inside the FastAPI lifespan; in multi-replica deployments, extract it to a single scheduled worker/cron to avoid redundant DB scans every 300s.

### E. Transport & Perimeter Security
- [ ] **TLS / HTTPS Termination**: Enforce HTTPS (`HSTS`, TLS 1.2+) at the ingress/load balancer; never serve JWT Bearer auth over plain HTTP in production.
- [ ] **Verify CI & Security Gate**: Ensure `.github/workflows/ci.yml` (`pytest backend/tests -v`, `python -m app.evaluation.ci_gate`, `npm run build`) passes on the release commit.
