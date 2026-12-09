"""PostgreSQL-backed atomic HMAC-SHA256 rate limiter for authentication routes."""

import hashlib
import hmac
import logging
import math
import time
from threading import Lock

from sqlalchemy import delete, text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import get_settings
from app.db.session import get_session_factory
from app.models.rate_limit import AuthRateLimit

logger = logging.getLogger(__name__)

_ATOMIC_UPSERT_SQL = text(
    """
    INSERT INTO auth_rate_limits (bucket_key, window_started_at, attempt_count, expires_at)
    VALUES (:bucket_key, now(), 1, now() + make_interval(secs => :window_seconds))
    ON CONFLICT (bucket_key) DO UPDATE SET
        window_started_at = CASE
            WHEN auth_rate_limits.expires_at <= now() THEN now()
            ELSE auth_rate_limits.window_started_at
        END,
        attempt_count = CASE
            WHEN auth_rate_limits.expires_at <= now() THEN 1
            ELSE auth_rate_limits.attempt_count + 1
        END,
        expires_at = CASE
            WHEN auth_rate_limits.expires_at <= now()
                THEN now() + make_interval(secs => :window_seconds)
            ELSE auth_rate_limits.expires_at
        END
    RETURNING attempt_count, expires_at, now() AS server_now
    """
)

_CLEANUP_EXPIRED_SQL = text(
    """
    DELETE FROM auth_rate_limits
    WHERE ctid IN (
        SELECT ctid
        FROM auth_rate_limits
        WHERE expires_at <= now()
        ORDER BY expires_at ASC
        LIMIT :batch_size
    )
    """
)


class RateLimitServiceUnavailableError(RuntimeError):
    """Raised when rate-limit enforcement cannot be completed safely."""


def compute_rate_limit_key(scope: str, identifier: str, secret: str) -> str:
    """Compute a fixed-length HMAC-SHA256 bucket key so raw IPs/emails stay out of DB."""
    payload = f"{scope}:{identifier}".encode()
    return hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()


class PostgresRateLimiter:
    """Concurrency-safe, multi-instance PostgreSQL rate limiter for serverless functions."""

    def __init__(self) -> None:
        self._cleanup_lock = Lock()
        self._last_cleanup_monotonic: float | None = None

    def check(
        self,
        scope: str,
        identifier: str,
        max_attempts: int,
        window_seconds: int,
    ) -> tuple[bool, int]:
        """Atomically increment the window counter and return (allowed, retry_after_seconds)."""
        bounded_attempts = max(1, max_attempts)
        bounded_window = max(1, window_seconds)

        try:
            settings = get_settings()
            secret = settings.effective_rate_limit_secret
            bucket_key = compute_rate_limit_key(scope, identifier, secret)
            session_factory = get_session_factory()
            # Use an isolated short-lived session so 401/403 route failures cannot roll back counts.
            with session_factory() as db:
                row = db.execute(
                    _ATOMIC_UPSERT_SQL,
                    {
                        "bucket_key": bucket_key,
                        "window_seconds": float(bounded_window),
                    },
                ).one()
                db.commit()
        except (SQLAlchemyError, RuntimeError) as exc:
            logger.warning("Auth rate limiter failed closed: %s", type(exc).__name__)
            raise RateLimitServiceUnavailableError(
                "Authentication rate limit check failed."
            ) from exc

        self._maybe_cleanup_expired(
            interval_seconds=settings.AUTH_RATE_LIMIT_CLEANUP_INTERVAL_SECONDS,
            batch_size=settings.AUTH_RATE_LIMIT_CLEANUP_BATCH_SIZE,
        )

        attempt_count, expires_at, server_now = row
        if attempt_count > bounded_attempts:
            remaining_seconds = (expires_at - server_now).total_seconds()
            retry_after = max(1, math.ceil(remaining_seconds))
            return False, retry_after

        return True, 0

    def _maybe_cleanup_expired(self, interval_seconds: int, batch_size: int) -> int:
        """Run bounded expired-row cleanup at most once per configured interval."""
        should_run = False
        now_mono = time.monotonic()
        with self._cleanup_lock:
            if (
                self._last_cleanup_monotonic is None
                or (now_mono - self._last_cleanup_monotonic) >= max(1, interval_seconds)
            ):
                self._last_cleanup_monotonic = now_mono
                should_run = True

        if not should_run:
            return 0

        try:
            return self.cleanup_expired(batch_size=batch_size)
        except SQLAlchemyError as exc:
            logger.warning("Rate limit cleanup skipped: %s", type(exc).__name__)
            return 0

    def cleanup_expired(self, batch_size: int | None = None) -> int:
        """Delete up to batch_size expired rate-limit buckets using the expires_at index."""
        settings = get_settings()
        limit = max(
            1,
            batch_size if batch_size is not None else settings.AUTH_RATE_LIMIT_CLEANUP_BATCH_SIZE,
        )
        with get_session_factory()() as db:
            result = db.execute(_CLEANUP_EXPIRED_SQL, {"batch_size": limit})
            db.commit()
            return int(result.rowcount or 0)

    def reset(self) -> None:
        """Clear all rate-limit rows (used between automated tests)."""
        with get_session_factory()() as db:
            db.execute(delete(AuthRateLimit))
            db.commit()
        with self._cleanup_lock:
            self._last_cleanup_monotonic = time.monotonic()


auth_rate_limiter = PostgresRateLimiter()
