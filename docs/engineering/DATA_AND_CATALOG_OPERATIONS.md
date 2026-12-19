# Data Governance & Catalog Operations

This document specifies how catalog data enters **ShopMind AI**, how vector indices stay synchronized with the relational database, and how synthetic evaluation benchmarks are isolated from production data.

---

## 1. Product Catalog Ingestion Contract

Implemented in [ingestion.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind AI — RAG-Based Intelligent Shopping Assistant/backend/app/rag/ingestion.py).

### Supported Ingestion Channels
1. **Bootstrap Sync**: `initialize_system()` in `main.py` compares `Product` DB count against `data/sample_products.csv` on startup and ingests new rows, logging `BOOTSTRAP_SEED_CATALOG` in `audit_logs`.
2. **Bulk Admin Upload (`POST /api/admin/upload`)**: Accepts `.csv` or `.json` (`UTF-8`, max `MAX_UPLOAD_SIZE_MB`, default `10 MB`). Requires `admin` JWT.
3. **Manual Admin Entry (`POST /api/admin/products`)**: Accepts `ProductCreateRequest` JSON. Requires `admin` JWT.

### Required & Normalized Fields
| Field | Validation / Normalization |
| :--- | :--- |
| `name` (or `product_name`) | Required, minimum 2 characters |
| `product_id` | Optional on upload; auto-generated as `PROD-<CAT3>-<HEX6>` if omitted |
| `brand` / `category` | Defaults to `Generic` / `Electronics` if omitted; auto-creates `ProductCategory` slug rows |
| `price` | Strips `₹` and `,`; must be numeric in `[0, 10_000_000]` |
| `discount` | Clamped to `[0.0, 95.0]` |
| `rating` | Clamped to `[0.0, 5.0]` (defaults to `4.0` on upload, `4.2` in manual schema) |
| `review_count` | Non-negative integer |
| `specifications` | Accepts JSON object, JSON string, or `key: value; key2: value2` pairs; keys lowercased |
| `features` | Accepts JSON array or comma-separated string |
| `description` & `specifications` | Passed through `AISecurityGuard.sanitize_untrusted_document()` to neutralize indirect prompt injection (`OWASP LLM01`) |

Every batch records an `IngestionJob` row (`total_records`, `ingested_count`, `updated_count`, `skipped_duplicates`, `failed_count`, `error_details`, `status`) and an `AuditLog` entry (`actor_email`, `action`, `resource_id`).

---

## 2. Vector Index Synchronization & Cache Invalidation

1. **Chunk Construction**: `HybridRAGEngine.build_product_document()` serializes `product_id`, `name`, `brand`, `category`, `price`, `discount`, `rating`, `review_count`, `availability`, sanitized `description`, `features`, `specifications`, and `product_metadata.use_case` into a single structured chunk per product.
2. **Index Generation**: `build_index_from_db()` encodes all products via `EmbeddingEngine` (`all-MiniLM-L6-v2` 384-D, or 512-D L2 TF-IDF fallback), builds `faiss.IndexFlatIP` (or `NumpyInnerProductIndex`), writes `products.faiss` + `metadata.json` to `VECTOR_INDEX_DIR`, fits `BM25Index`, and marks `Product.is_indexed = True`.
3. **Cache Invalidation**:
   - `POST /api/rag/reindex` explicitly calls `query_cache.invalidate_all()` so stale `/api/rag/search` results (TTL `120s`, max `256` entries) are flushed immediately.
   - `rag_engine.ensure_initialized(db)` automatically triggers a rebuild if `len(rag_engine.products_cache) != db.query(Product).count()`.

---

## 3. Wishlist Price-Drop Alert Worker

Implemented in [price_alerts.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind AI — RAG-Based Intelligent Shopping Assistant/backend/app/services/price_alerts.py) and scheduled in [main.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind AI — RAG-Based Intelligent Shopping Assistant/backend/app/main.py):
- Runs every **300 seconds** via `_price_drop_background_loop()` (and on startup, plus on-demand via `GET /api/wishlist/alerts`, `POST /api/wishlist/alerts/check`, or `PATCH /api/wishlist/{product_id}/target-price`).
- Evaluates every `WishlistItem` with `target_price IS NOT NULL`:
  - If `product.price <= target_price`: sets `alert_triggered = True`, records `triggered_price` and `alert_triggered_at`.
  - If `product.price > target_price`: resets `alert_triggered = False`, `triggered_price = None`, `alert_triggered_at = None`.

---

## 4. Synthetic vs. Production Data Separation

- **Catalog Seed (`data/sample_products.csv`)**: Curated 114-product catalog across 11 categories and 70 brands for reproducible demos and benchmarks. Replace or clear before loading live merchant SKUs.
- **Evaluation Benchmark (`data/evaluation_questions.json`)**: Contains 156 synthetic labeled queries (`"is_synthetic": true`), mirrored in `backend/evaluation_dataset/evaluation_questions.json`. API evaluation responses stamp `"is_synthetic_benchmark": true`. Never mix customer chat logs (`conversations`/`messages`) into `evaluation_questions.json` without PII scrubbing.
- **Conversation Privacy**: `AISecurityGuard.redact_conversation_secrets()` strips Gemini keys, `sk-*` keys, and 13–16 digit card numbers before persisting `Message` rows.
