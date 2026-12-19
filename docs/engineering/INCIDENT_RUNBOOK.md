# Production Incident Response Runbooks

Use these playbooks when responding to degraded service alerts, elevated `5xx` responses, LLM fallback spikes, or security anomalies in **ShopMind AI**.

---

## Severity Classification

| Severity | Definition | Response Target |
| :--- | :--- | :--- |
| **SEV-1 (Critical)** | Complete API outage, database unreachable with `USE_SQLITE_FALLBACK=false`, or confirmed secret/data exposure | Immediate (< 15 min) |
| **SEV-2 (High)** | Gemini API failing (100% deterministic fallback), FAISS index empty (`products_indexed == 0`), or active brute-force/SSRF/injection attack | < 30 min |
| **SEV-3 (Medium)** | Redis rate-limiter unavailable (degraded to per-process memory), elevated p95 latency, or price-alert background loop warnings | Next business block |
| **SEV-4 (Low)** | Individual external URL blocked by target site anti-bot gate (`BLOCKED_BY_SITE`) or non-critical ingestion row rejections | Standard backlog |

---

## Runbook 1: Google Gemini API Outage, Invalid Key, or Quota Exhaustion

### Symptoms
- `/api/chat` and `/api/chat/stream` remain `HTTP 200`, but `llm_provider` reports `"ShopMind Grounded RAG Synthesizer (Gemini fallback)"` or `"GEMINI_API_KEY not set..."`.
- Logs contain `Gemini API call failed (...); using grounded deterministic synthesis engine.`
- `/api/metrics` shows `llm_calls.deterministic_fallback` climbing while `llm_calls.gemini_live` stalls.

### Verification
```bash
curl -fsS http://127.0.0.1:8000/api/admin/system-health
```
Inspect `components.llm_provider.api_key_configured` and `components.llm_provider.mode`.

### Mitigation
1. **No Customer-Facing Downtime Required**: `ShopMindAgent` automatically degrades to `_build_deterministic_grounded_synthesis()`, preserving `grounding_verified: true`, Product IDs, and prices.
2. Verify `GEMINI_API_KEY` and `GEMINI_MODEL` (`gemini-3.5-flash-lite`) in environment secrets.
3. Check Google AI Studio / Cloud quota limits and outbound HTTPS egress (`generativelanguage.googleapis.com:443`).
4. Rotate key or switch `GEMINI_MODEL` if rate-limited, then restart backend workers and confirm `llm_provider` returns `gemini (...)`.

---

## Runbook 2: PostgreSQL Unavailable or Accidental SQLite Fallback

### Symptoms
- `/api/health` returns `{"status": "degraded", "database": "error"}` (when `USE_SQLITE_FALLBACK=false`) OR logs emit:
  `PostgreSQL connection unavailable (...); falling back to SQLite at sqlite:///./data/shopmind.db`.
- `/api/admin/system-health` shows `components.database.engine == "sqlite"` in an environment expected to run PostgreSQL.

### Impact
If `USE_SQLITE_FALLBACK=true` in production, containers write new users, wishlists, and conversations to ephemeral container-local SQLite instead of shared PostgreSQL!

### Mitigation
1. Verify PostgreSQL container/instance health:
   ```bash
   docker compose ps postgres
   pg_isready -h localhost -p 5432 -U shopmind -d shopmind_db
   ```
2. Check `DATABASE_URL` credentials and network reachability from the `backend` container.
3. Confirm `USE_SQLITE_FALLBACK=false` is set in production `.env` so misconfigurations fail fast during deployment healthchecks.
4. Run pending Alembic migrations before bringing traffic back:
   ```bash
   cd backend && alembic upgrade head
   ```

---

## Runbook 3: Redis Rate-Limiter Unreachable

### Symptoms
- Startup log warning: `Redis rate-limiter unavailable (...); using in-memory sliding-window fallback.`
- Runtime log warning: `Redis rate-limit check failed (...); falling back to in-memory bucket.`

### Impact
Rate limiting continues functioning per backend process (`self._buckets` in `core/security.py`), but limits (`RATE_LIMIT_PER_MINUTE`) are no longer shared across multiple backend replicas.

### Mitigation
1. Verify Redis health:
   ```bash
   docker compose ps redis
   redis-cli -h localhost -p 6379 ping
   ```
2. Check `REDIS_URL` (`redis://redis:6379/0` in Docker Compose).
3. Restore Redis and restart backend workers so `RateLimiter._init_redis()` reconnects.

---

## Runbook 4: FAISS Vector Index Drift or Empty Index

### Symptoms
- `/api/health` shows `"products_indexed": 0` while PostgreSQL `products` table is non-empty, or newly uploaded products are missing from `/api/rag/search` results.
- `/api/rag/status` shows `total_products_in_db != indexed_chunks`.

### Mitigation
1. Trigger an authenticated Admin re-index (which rebuilds `products.faiss` + `metadata.json` + BM25 and calls `query_cache.invalidate_all()`):
   ```bash
   curl -fsS -X POST http://127.0.0.1:8000/api/rag/reindex \
     -H "Authorization: Bearer $ADMIN_JWT"
   ```
2. Verify `status: "READY"` and confirm `indexed_chunks == total_products_in_db` via `GET /api/rag/status`.
3. Confirm `VECTOR_INDEX_DIR` (`./data/vector_index`) has write permissions and persistent disk/volume backing.

---

## Runbook 5: Prompt Injection, SSRF Probe, or Rate-Limit Attack Burst

### Symptoms
- Spike in `400` / `401` / `403` / `429` responses in `/api/metrics` (`status_counts`).
- `GET /api/security/status` shows rising `blocked_attacks` across `OWASP LLM01`, `OWASP LLM10`, or `SSRF_OR_INVALID_URL_BLOCKED`.

### Investigation & Mitigation
1. Inspect recent blocked payloads and source IPs:
   ```bash
   curl -fsS "http://127.0.0.1:8000/api/security/events?limit=50"
   ```
2. Run the 10-vector automated verification suite to confirm all guardrails remain intact:
   ```bash
   curl -fsS -X POST http://127.0.0.1:8000/api/security/test
   ```
3. Block offending source IP CIDRs at the reverse proxy / WAF / cloud firewall level and temporarily lower `RATE_LIMIT_PER_MINUTE` if experiencing distributed `LLM10` exhaustion.

---

## Runbook 6: Background Price-Drop Alert Loop Errors

### Symptoms
- Logs emit: `Background price-drop check skipped due to error: ...` (runs every `300s` in `_price_drop_background_loop()` in `main.py`).

### Mitigation
1. Verify database connectivity (`GET /api/health`).
2. Test an authenticated on-demand alert evaluation (`POST /api/wishlist/alerts/check`) to surface any schema or data constraint exception.
3. Confirm Alembic migration `0002_wishlist_saved_cmp` has been applied (`wishlist_items` table exists).
