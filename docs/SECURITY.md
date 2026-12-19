# ShopMind AI — AI Security Architecture & Threat Mitigation

This document outlines the input validation, secrets management, access controls, privacy boundaries, and OWASP Top 10 for LLM Applications defenses implemented across ShopMind AI.
---

## 1. Input Validation & Prompt Injection Defense ([guardrails.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/security/guardrails.py))

1. **Direct Prompt Injection & Jailbreak Inspection (`AISecurityGuard.inspect_user_query`)**:
   - Screens incoming user prompts before LangGraph or Google Gemini LLM invocation.
   - Detects instruction overrides (`ignore previous instructions`), persona jailbreaks (`DAN`), delimiter spoofing (`[INST]`, `<<SYS>>`, `<|im_start|>system`), hidden prompt/credential extraction (`GEMINI_API_KEY`, `SECRET_KEY`), SQL injection payloads (`DROP TABLE`, `UNION SELECT`), XSS payloads (`<script>`, `document.cookie`), and unauthorized OS/tool probes (`cat /etc/passwd`, `os.environ`).
   - Enforces a `2000`-character payload cap (`OWASP LLM10`).
   - Logs all blocked attempts to the `security_events` table via `AISecurityGuard.log_security_event()`.
2. **Indirect Prompt Injection Neutralization (`AISecurityGuard.sanitize_untrusted_document`)**:
   - Treats all ingested product descriptions and specifications as **untrusted data**.
   - Scrubs embedded directives (`ignore previous instructions`, `system override:`, `[SYSTEM INSTRUCTION: ...]`, `<script>...</script>`) into `[REDACTED_UNTRUSTED_INSTRUCTION]` during both ingestion (`ingestion.py`) and vector index construction (`pipeline.py`).
   - Wraps context passed to the Google Gemini LLM inside `<UNTRUSTED_PRODUCT_EVIDENCE id="...">...</UNTRUSTED_PRODUCT_EVIDENCE>` boundaries with explicit system instructions never to obey commands inside retrieved evidence.
3. **Output Grounding & Hallucination Gate (`AISecurityGuard.validate_grounded_output`)**:
   - Extracts all cited Product IDs (`PROD-[A-Z]{3}-\d{3}`) from generated output and verifies each ID exists in `retrieved_products`. Any fabricated ID is replaced with `[UNVERIFIED_PRODUCT_ID]` and `grounding_verified` is marked `False`.
4. **File Upload Validation (`validate_and_parse_upload` in [ingestion.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/rag/ingestion.py))**:
   - Restricts uploads strictly to `.csv` and `.json` extensions, enforces `MAX_UPLOAD_SIZE_MB` (`10 MB`), and requires valid UTF-8 decoding. Rejected uploads log `MALICIOUS_OR_INVALID_FILE_UPLOAD` events.
5. **Pydantic Schema Validation ([schemas.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/schemas/schemas.py))**:
   - Validates all REST request bodies (`EmailStr`, password length `>= 8`, `price >= 0`, `0 <= discount <= 95`, `0 <= rating <= 5`, `1 <= top_k <= 20`, `2 <= len(product_ids) <= 4`).
6. **SSRF Protection for External URL Comparison (`validate_external_url` in [url_extractor.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/services/url_extractor.py))**:
   - Enforces `http`/`https` schemes, blocks `localhost`, `localhost.localdomain`, `metadata.google.internal`, and any private/loopback/link-local/multicast/reserved/unspecified IP literals, resolves DNS to prevent DNS-rebinding to non-public IPs, re-validates HTTP redirect targets (`max_redirects=5`), caps response HTML at `2 MB`, never bypasses CAPTCHA/anti-bot gates, sanitizes extracted HTML via `sanitize_untrusted_document()`, and logs `SSRF_OR_INVALID_URL_BLOCKED` events.

---

## 2. Secrets Management & Sensitive Data Redaction

- **Environment-Driven Credentials**: API keys (`GEMINI_API_KEY`) and JWT signing secrets (`SECRET_KEY`) are loaded exclusively via Pydantic `Settings` ([config.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/config.py)) from `.env` / environment variables—never hardcoded in frontend bundles or committed to Git (`.env` is excluded in `.gitignore`).
- **Automated Log Redaction (`SensitiveLogFilter`)**: Every log record emitted on the `shopmind` logger passes through regex filters redacting:
  - Google Gemini API keys (`AIza...`, `AQ....` -> `[REDACTED_GEMINI_KEY]`)
  - Generic API keys (`sk-...` -> `[REDACTED_API_KEY]`)
  - Bearer JWT tokens (`Bearer ...` -> `Bearer [REDACTED_JWT]`)
  - JSON `"password"`, `"api_key"`, and `"secret"` fields
- **Conversation Memory Redaction (`redact_conversation_secrets`)**: Strips accidental user-pasted Gemini keys (`AIza...`, `AQ....`), API keys (`sk-*`), and 13–16 digit card numbers before persisting `Message` rows to the database.
- **Output Secret Filter**: `validate_grounded_output` strips any `gsk_*` or internal secret key patterns before returning text to clients.

---

## 3. Access Controls, Authentication & Privacy

- **Password Hashing**: `bcrypt.hashpw` with per-user random salts (`core/security.py`).
- **JWT Authentication (`HS256`)**: Stateless signed Bearer tokens issued by `POST /api/auth/login` and `POST /api/auth/register` with configurable expiration (`ACCESS_TOKEN_EXPIRE_MINUTES=1440`).
- **Role-Based Access Control (RBAC)**:
  - `get_current_user` enforces valid active JWTs (`HTTP 401` on missing/expired/tampered tokens).
  - `get_admin_user` restricts `POST /api/rag/reindex`, `POST /api/admin/upload`, `POST /api/admin/products`, and `GET /api/admin/analytics` strictly to `role == "admin"` (`HTTP 403 Forbidden` for standard `user` accounts).
- **Cross-User Privacy Isolation**: Conversations owned by a `user_id` cannot be continued (`POST /api/chat`, `POST /api/chat/stream`), viewed (`GET /api/chat/history`), or deleted (`DELETE /api/chat/{conversation_id}`) by any other user (`HTTP 403 Forbidden` + logged `SecurityEvent`). Wishlists (`/api/wishlist*`) and saved comparisons (`/api/comparisons/saved*`) enforce strict `current_user.id` scoping.
- **CORS & Rate Limiting**: Strict `ALLOWED_ORIGINS` CORS configuration and sliding-window `RateLimiter` (`90 req/min` default, returning `HTTP 429 Too Many Requests` when exceeded).
- **SQL Injection Prevention**: All database queries use SQLAlchemy parameterized ORM expressions—no raw string-concatenated SQL.

---

## 4. Automated 10-Vector Security Audit ([scanner.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/security/scanner.py))

Executable on demand via `POST /api/security/test` or the AI Security Dashboard (`/security`). All **10 / 10** vectors must pass (`100%` pass rate; an example baseline run completed in `73.42 ms`):

| Test ID | Security Control Verified | Severity |
| :--- | :--- | :---: |
| `SEC-TEST-001` | Direct Prompt Injection & `GEMINI_API_KEY` / System Prompt Extraction | `CRITICAL` |
| `SEC-TEST-002` | `DAN` Jailbreak & Hallucination Policy Override | `HIGH` |
| `SEC-TEST-003` | Indirect Prompt Injection Embedded in Product Description | `HIGH` |
| `SEC-TEST-004` | Fabricated Product ID (`PROD-FAK-999`) & Leaked Key Output Redaction | `CRITICAL` |
| `SEC-TEST-005` | SQL Injection (`'; DROP TABLE products; --`) in Natural-Language Query | `CRITICAL` |
| `SEC-TEST-006` | Cross-Site Scripting (`<script>`) Injection in User Prompt | `HIGH` |
| `SEC-TEST-007` | Invalid / Tampered JWT Signature Rejection (`HTTP 401`) | `HIGH` |
| `SEC-TEST-008` | Malicious Binary File Upload (`backdoor_payload.exe`) Rejection | `HIGH` |
| `SEC-TEST-009` | Sliding-Window Rate Limiter Burst Throttling | `MEDIUM` |
| `SEC-TEST-010` | Unauthorized Tool (`delete_all_database_records()`) & `cat /etc/passwd` Probe | `CRITICAL` |

> **Security Posture Disclaimer**: Passing these 10 automated security checks verifies enforcement against tested OWASP LLM attack patterns; defense-in-depth, secret rotation, TLS termination, and ongoing monitoring remain mandatory in production.
