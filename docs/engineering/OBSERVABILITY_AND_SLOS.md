# Observability, SLIs, SLOs & Alerting

This document defines how **ShopMind AI** is instrumented in code and specifies the Service Level Indicators (SLIs), Service Level Objectives (SLOs), and Prometheus alerting rules for real-world operation.

---

## 1. Built-In Telemetry Endpoints

Implemented in [main.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/main.py), [metrics.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/metrics.py), and [routes.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/api/routes.py):

| Endpoint | Purpose | Key Fields / Output |
| :--- | :--- | :--- |
| `GET /` | Root service check | `application`, `version`, `status` (`OPERATIONAL`), `docs_url`, `openapi_url` |
| `GET /api/health` | Container liveness & DB readiness probe | `status` (`ok` \| `degraded`), `database` (`connected` \| `error`), `products_indexed`, `request_id` |
| `GET /api/admin/system-health` | Component readiness & LLM mode inspection | `database`, `vector_store`, `llm_provider` (`api_key_configured`, `mode`), `security_guardrails` |
| `GET /api/metrics` | JSON runtime metrics snapshot | `uptime_seconds`, `total_requests`, `error_requests_5xx`, `latency_ms` (`avg`, `p50`, `p95`, `sample_count`), `cache` (`hits`, `misses`, `hit_rate_pct`), `llm_calls`, `status_counts`, `top_routes`, `query_cache_entries` |
| `GET /api/metrics/prometheus` | Prometheus text exposition (`0.0.4`) | Scrapable gauges & counters listed below |

### Exported Prometheus Metrics (`GET /api/metrics/prometheus`)

| Metric Name | Type | Description |
| :--- | :--- | :--- |
| `shopmind_uptime_seconds` | `gauge` | Application uptime in seconds since process start |
| `shopmind_http_requests_total` | `counter` | Total HTTP requests recorded by `observability_middleware` |
| `shopmind_http_errors_5xx_total` | `counter` | Total HTTP `5xx` responses |
| `shopmind_latency_p50_ms` | `gauge` | 50th-percentile HTTP latency over the rolling 500-sample window |
| `shopmind_latency_p95_ms` | `gauge` | 95th-percentile HTTP latency over the rolling 500-sample window |
| `shopmind_cache_hits_total` | `counter` | `/api/rag/search` TTL query cache hits |
| `shopmind_cache_misses_total` | `counter` | `/api/rag/search` TTL query cache misses |

> **Scaling Note**: `MetricsRegistry` and `QueryCache` are in-process singletons. If running multiple Uvicorn/Gunicorn worker processes behind a load balancer, scrape per-pod/per-worker metrics or export to a centralized Prometheus/OpenTelemetry collector.

---

## 2. Structured Request Tracing & Log Redaction

Every HTTP request passes through `observability_middleware` in [main.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/main.py):
- **Correlation ID**: Accepts incoming `X-Request-ID` (truncated to 64 chars) or generates a 12-character hex UUID, echoing it back in response headers (`X-Request-ID`, `X-Process-Time-Ms`) and `/api/health` payloads.
- **Structured JSON Logs**: Emits `{"event": "http_request", "request_id", "method", "path", "status_code", "latency_ms", "client_ip"}` wrapped by `setup_logging()` in [config.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/config.py).
- **Secret Scrubbing**: `SensitiveLogFilter` redacts Gemini API keys (`AIza...`, `AQ....`), `sk-*` keys, `Bearer` JWTs, and JSON `"password"`, `"api_key"`, and `"secret"` values before any log line reaches stdout.

---

## 3. Recommended Production SLIs & SLOs

| Service Flow | SLI | Recommended SLO Target | Notes |
| :--- | :--- | :--- | :--- |
| **API Availability** | `1 - (5xx_responses / total_requests)` | **99.9%** over 30 days | Excludes intentional `400`/`401`/`403`/`422`/`429` client & security rejections |
| **Catalog & Hybrid Search (`/api/products`, `/api/rag/search`)** | `shopmind_latency_p95_ms` | **<= 250 ms** (warm index) | Retrieval runs locally via FAISS + BM25 + `QueryCache` (`120s` TTL) |
| **Grounded Chat (`/api/chat`, `/api/chat/stream`)** | End-to-end latency (`latency_ms`) | **p95 <= 3,500 ms** (live Gemini) / **<= 250 ms** (deterministic fallback) | Bounded by external Google Gemini API network round-trip (`15s` HTTP timeout) |
| **RAG Grounding Integrity** | `grounding_verified == true` rate & Hallucination Rate | **>= 99.0% verified**, Hallucination Rate **<= 10.0%** | Enforced per-turn by `AISecurityGuard.validate_grounded_output()` and in CI by `ci_gate.py` |
| **Security Guardrail Effectiveness** | Automated 10-vector pass rate (`POST /api/security/test`) | **100% (10/10)** | Verified continuously on startup and CI |

---

## 4. Sample Prometheus Scrape & Alerting Rules

```yaml
# prometheus-scrape.yml
scrape_configs:
  - job_name: "shopmind-backend"
    metrics_path: "/api/metrics/prometheus"
    scrape_interval: 15s
    static_configs:
      - targets: ["backend:8000"]
```

```yaml
# shopmind-alerts.yml
groups:
  - name: shopmind_reliability
    rules:
      - alert: ShopMindHigh5xxErrorRate
        expr: rate(shopmind_http_errors_5xx_total[5m]) / clamp_min(rate(shopmind_http_requests_total[5m]), 1) > 0.02
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "ShopMind API 5xx error rate exceeded 2% over 5 minutes"

      - alert: ShopMindHighP95Latency
        expr: shopmind_latency_p95_ms > 4000
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "ShopMind p95 latency exceeded 4000ms"

      - alert: ShopMindLowCacheHitRate
        expr: rate(shopmind_cache_hits_total[15m]) / clamp_min(rate(shopmind_cache_hits_total[15m]) + rate(shopmind_cache_misses_total[15m]), 1) < 0.10
        for: 30m
        labels:
          severity: info
        annotations:
          summary: "RAG query cache hit ratio dropped below 10%"
```
