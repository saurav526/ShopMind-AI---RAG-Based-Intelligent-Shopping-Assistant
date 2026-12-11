"""Lightweight thread-safe observability metrics registry with Prometheus exposition support."""

import threading
import time
from collections import deque
from typing import Any, Deque, Dict


class MetricsRegistry:
    """Tracks HTTP request counts, latency percentiles (p50/p95), cache hit rate, and LLM usage."""

    def __init__(self, max_samples: int = 500):
        self._lock = threading.Lock()
        self._started_at = time.time()
        self._total_requests = 0
        self._error_requests = 0
        self._status_counts: Dict[int, int] = {}
        self._route_counts: Dict[str, int] = {}
        self._latencies_ms: Deque[float] = deque(maxlen=max_samples)
        self._cache_hits = 0
        self._cache_misses = 0
        self._llm_calls: Dict[str, int] = {}

    def record_request(self, path: str, status_code: int, latency_ms: float) -> None:
        with self._lock:
            self._total_requests += 1
            if status_code >= 500:
                self._error_requests += 1
            self._status_counts[status_code] = self._status_counts.get(status_code, 0) + 1
            self._route_counts[path] = self._route_counts.get(path, 0) + 1
            self._latencies_ms.append(round(latency_ms, 2))

    def record_cache(self, hit: bool) -> None:
        with self._lock:
            if hit:
                self._cache_hits += 1
            else:
                self._cache_misses += 1

    def record_llm_provider(self, provider: str) -> None:
        key = "gemini_live" if provider.startswith("gemini") else "deterministic_fallback"
        with self._lock:
            self._llm_calls[key] = self._llm_calls.get(key, 0) + 1

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            samples = sorted(self._latencies_ms)
            n = len(samples)
            p50 = samples[int(0.50 * (n - 1))] if n else 0.0
            p95 = samples[int(0.95 * (n - 1))] if n else 0.0
            avg = round(sum(samples) / n, 2) if n else 0.0
            total_cache = self._cache_hits + self._cache_misses
            hit_rate = round((self._cache_hits / total_cache) * 100, 1) if total_cache else 0.0
            uptime_s = round(time.time() - self._started_at, 1)
            top_routes = sorted(self._route_counts.items(), key=lambda x: x[1], reverse=True)[:8]

            return {
                "uptime_seconds": uptime_s,
                "total_requests": self._total_requests,
                "error_requests_5xx": self._error_requests,
                "latency_ms": {
                    "avg": avg,
                    "p50": p50,
                    "p95": p95,
                    "sample_count": n,
                },
                "cache": {
                    "hits": self._cache_hits,
                    "misses": self._cache_misses,
                    "hit_rate_pct": hit_rate,
                },
                "llm_calls": dict(self._llm_calls),
                "status_counts": {str(k): v for k, v in sorted(self._status_counts.items())},
                "top_routes": [{"path": p, "count": c} for p, c in top_routes],
            }

    def to_prometheus(self) -> str:
        snap = self.snapshot()
        lines = [
            "# HELP shopmind_uptime_seconds Application uptime in seconds",
            "# TYPE shopmind_uptime_seconds gauge",
            f"shopmind_uptime_seconds {snap['uptime_seconds']}",
            "# HELP shopmind_http_requests_total Total HTTP requests handled",
            "# TYPE shopmind_http_requests_total counter",
            f"shopmind_http_requests_total {snap['total_requests']}",
            "# HELP shopmind_http_errors_5xx_total Total HTTP 5xx responses",
            "# TYPE shopmind_http_errors_5xx_total counter",
            f"shopmind_http_errors_5xx_total {snap['error_requests_5xx']}",
            "# HELP shopmind_latency_p50_ms 50th percentile HTTP latency in ms",
            "# TYPE shopmind_latency_p50_ms gauge",
            f"shopmind_latency_p50_ms {snap['latency_ms']['p50']}",
            "# HELP shopmind_latency_p95_ms 95th percentile HTTP latency in ms",
            "# TYPE shopmind_latency_p95_ms gauge",
            f"shopmind_latency_p95_ms {snap['latency_ms']['p95']}",
            "# HELP shopmind_cache_hits_total Query cache hits",
            "# TYPE shopmind_cache_hits_total counter",
            f"shopmind_cache_hits_total {snap['cache']['hits']}",
            "# HELP shopmind_cache_misses_total Query cache misses",
            "# TYPE shopmind_cache_misses_total counter",
            f"shopmind_cache_misses_total {snap['cache']['misses']}",
        ]
        return "\n".join(lines) + "\n"


metrics_registry = MetricsRegistry()
