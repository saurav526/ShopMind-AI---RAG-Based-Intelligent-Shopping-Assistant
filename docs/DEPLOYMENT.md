# ShopMind AI — Deployment, Migrations & Reproducible Local Setup

This document covers environment configuration, reproducible local setup, database migrations, and containerized production deployment.


---

## 1. Environment Variables Matrix ([.env.example](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/.env.example))

| Variable | Default / Example | Required | Purpose |
| :--- | :--- | :---: | :--- |
| `GEMINI_API_KEY` | `""` (empty) | Optional (for live Gemini) | Google Gemini API credential (`AIza...`). If omitted, falls back cleanly to the Grounded RAG Deterministic Synthesizer. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Yes | Configurable Google Gemini model name. |
| `EMBEDDING_MODEL` | `sentence-transformers/all-MiniLM-L6-v2` | Yes | Local Hugging Face SentenceTransformer model (falls back to 512-D L2 TF-IDF if offline). |
| `CROSS_ENCODER_MODEL` | `cross-encoder/ms-marco-MiniLM-L-6-v2` | Yes | Configured cross-encoder model identifier in `Settings`. |
| `VECTOR_STORE_BACKEND` | `faiss` | Yes | Vector store backend identifier (`faiss` with automatic `NumpyInnerProductIndex` fallback). |
| `VECTOR_INDEX_DIR` | `./data/vector_index` | Yes | Directory storing serialized FAISS index and `metadata.json`. |
| `DATABASE_URL` | `postgresql+psycopg2://shopmind:shopmind_secret@localhost:5432/shopmind_db` | Yes | Primary PostgreSQL connection URI. |
| `SQLITE_FALLBACK_URL` | `sqlite:///./data/shopmind.db` | Optional | Local SQLite database path used when `USE_SQLITE_FALLBACK=true`. |
| `USE_SQLITE_FALLBACK` | `true` | Yes | Enables automatic fallback to SQLite when local PostgreSQL is unavailable. |
| `REDIS_URL` | `redis://localhost:6379/0` | Optional | Redis connection URI for distributed sliding-window rate limiting (falls back to in-memory buckets if unreachable). |
| `SECRET_KEY` | `change-this-to-a-64-char-...` | Yes | HMAC-SHA256 signing key for JWT tokens (replace in production!). |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Yes | JWT token lifetime in minutes (24 hours default). |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000,...` | Yes | Comma-separated CORS allowlist. |
| `RATE_LIMIT_PER_MINUTE` | `90` (`60` in `.env.example`) | Yes | Per-client sliding-window request cap per minute. |
| `MAX_UPLOAD_SIZE_MB` | `10` | Yes | Maximum `.csv`/`.json` dataset upload size in MB. |

---

## 2. Reproducible Local Development Setup (Windows / macOS / Linux)

### Step 1: Configure `.env`
```powershell
Copy-Item .env.example .env
```
*(Optionally add your `GEMINI_API_KEY` inside `.env`.)*

### Step 2: Install Python Dependencies & Generate Datasets
```powershell
pip install -r requirements.txt
python backend/app/database/seed_generator.py
```

### Step 3: Start FastAPI Backend (Port `8000`)
```powershell
$env:PYTHONPATH="backend"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
On startup, `initialize_system(db)` in [main.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/main.py) automatically:
1. Creates all 13 relational tables.
2. Seeds pre-configured RBAC accounts (`admin@shopmind.ai` / `Admin@ShopMind2026!`, `demo@shopmind.ai` / `Shopper@2026!`).
3. Ingests `data/sample_products.csv` (`114` products across `11` categories and `70` brands).
4. Builds and persists the FAISS + BM25 hybrid index.
5. Runs baseline evaluation and security scan if no prior runs exist.

### Step 4: Install & Start React Frontend (Port `5173`)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
*(Use `npm` on Linux/macOS or `npm.cmd` on Windows when PowerShell execution policy restricts `npm.ps1`.)*

---

## 3. Containerized Production Deployment (Docker Compose)

[docker-compose.yml](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docker-compose.yml) orchestrates 4 services:
1. `postgres` (`postgres:16-alpine`, port `5432`, healthcheck `pg_isready`, persistent volume `postgres_data`)
2. `redis` (`redis:7-alpine`, port `6379`, persistent volume `redis_data`)
3. `backend` (built from [backend/Dockerfile](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/Dockerfile) on `python:3.11-slim`, port `8000`, waits for healthy `postgres`)
4. `frontend` (multi-stage build from [frontend/Dockerfile](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/Dockerfile) compiling Vite bundle into `nginx:stable-alpine`, port `5173 -> 80`)

### Launch Full Stack
```bash
docker compose up --build -d
```

### Verify Container Health
```bash
docker compose ps
curl http://localhost:8000/api/health
curl http://localhost:8000/api/admin/system-health
```

---

## 4. Database Migrations (Alembic)

Alembic configuration lives in [alembic.ini](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/alembic.ini) and [env.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/migrations/env.py) with revisions `0001_initial_schema` and `0002_wishlist_saved_cmp` ([0002_wishlist_and_saved_comparisons.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/migrations/versions/0002_wishlist_and_saved_comparisons.py)).

```powershell
cd backend
alembic upgrade head
```

---

## 5. Production Readiness Checklist

- Replace `SECRET_KEY` in `.env` with a cryptographically random 64+ character secret (note `docker-compose.yml` defaults `env_file` to `.env.example`—switch to `.env` or orchestrator-injected secrets in production).
- Restrict `ALLOWED_ORIGINS` to your production frontend origin(s).
- Set `USE_SQLITE_FALLBACK=false` in production so failed PostgreSQL connections fail fast instead of falling back to local SQLite.
- Configure `GEMINI_API_KEY` via your container secret manager or CI/CD environment variables.
- Configure an Nginx `/api` reverse-proxy block or `VITE_API_BASE_URL` build argument for containerized frontend routing (see [PRODUCTION_READINESS_CHECKLIST.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/engineering/PRODUCTION_READINESS_CHECKLIST.md)).
- Terminate TLS (HTTPS) in front of Nginx and Uvicorn.
