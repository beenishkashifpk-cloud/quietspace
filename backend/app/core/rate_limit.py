"""Bounded in-memory sliding-window rate limiter for authentication endpoints."""

import math
import time
from collections import deque
from threading import Lock


class SlidingWindowRateLimiter:
    """Thread-safe bounded sliding-window rate limiter (single-process Render/MVP)."""

    def __init__(self, max_keys: int = 10_000) -> None:
        self._max_keys = max(1, max_keys)
        self._attempts: dict[str, deque[float]] = {}
        self._lock = Lock()

    def _prune_expired(self, cutoff: float) -> None:
        """Drop expired timestamps and evict empty keys to keep memory bounded."""
        empty_keys: list[str] = []
        for bucket_key, bucket in self._attempts.items():
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                empty_keys.append(bucket_key)
        for bucket_key in empty_keys:
            del self._attempts[bucket_key]

    def check(self, key: str, max_attempts: int, window_seconds: int) -> tuple[bool, int]:
        """Record an attempt and return (allowed, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - window_seconds

        with self._lock:
            bucket = self._attempts.get(key)
            if bucket is not None:
                while bucket and bucket[0] <= cutoff:
                    bucket.popleft()
                if not bucket:
                    del self._attempts[key]
                    bucket = None

            if bucket is None:
                if len(self._attempts) >= self._max_keys:
                    self._prune_expired(cutoff)
                while len(self._attempts) >= self._max_keys:
                    oldest_key = next(iter(self._attempts))
                    del self._attempts[oldest_key]
                bucket = deque()
                self._attempts[key] = bucket

            if len(bucket) >= max_attempts:
                retry_after = max(1, math.ceil(bucket[0] + window_seconds - now))
                return False, retry_after

            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        """Clear all recorded rate-limit buckets (used in automated tests)."""
        with self._lock:
            self._attempts.clear()


auth_rate_limiter = SlidingWindowRateLimiter()
