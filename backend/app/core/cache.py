"""TTL query response cache with automatic invalidation on catalog updates."""

import hashlib
import json
import threading
import time
from typing import Any, Dict, Optional, Tuple


class QueryCache:
    """Thread-safe in-memory LRU/TTL cache for deterministic search & comparison queries."""

    def __init__(self, ttl_seconds: int = 120, max_entries: int = 256):
        self.ttl_seconds = ttl_seconds
        self.max_entries = max_entries
        self._lock = threading.Lock()
        self._store: Dict[str, Tuple[float, Any]] = {}

    @staticmethod
    def make_key(namespace: str, payload: Dict[str, Any]) -> str:
        serialized = json.dumps(payload, sort_keys=True, default=str)
        digest = hashlib.sha256(serialized.encode("utf-8")).hexdigest()[:24]
        return f"{namespace}:{digest}"

    def get(self, key: str) -> Optional[Any]:
        now = time.time()
        with self._lock:
            entry = self._store.get(key)
            if not entry:
                return None
            expires_at, value = entry
            if now > expires_at:
                del self._store[key]
                return None
            return value

    def set(self, key: str, value: Any) -> None:
        now = time.time()
        with self._lock:
            if len(self._store) >= self.max_entries:
                oldest_key = min(self._store.items(), key=lambda item: item[1][0])[0]
                del self._store[oldest_key]
            self._store[key] = (now + self.ttl_seconds, value)

    def invalidate_all(self) -> int:
        with self._lock:
            count = len(self._store)
            self._store.clear()
            return count

    def size(self) -> int:
        with self._lock:
            return len(self._store)


query_cache = QueryCache(ttl_seconds=120, max_entries=256)
