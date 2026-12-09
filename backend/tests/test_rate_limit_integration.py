"""PostgreSQL integration tests for atomic HMAC-SHA256 rate limiting."""

import time
import uuid
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError

from app.core import rate_limit as rate_limit_module
from app.core.config import get_settings
from app.core.rate_limit import auth_rate_limiter, compute_rate_limit_key
from app.db.session import get_session_factory
from app.main import app
from app.models.rate_limit import AuthRateLimit

ALLOWED_ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def reset_rate_limiter() -> Generator[None]:
    """Ensure rate-limit buckets are clean before and after each test."""
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


@pytest.mark.integration
def test_concurrent_rate_limit_upserts_are_atomic() -> None:
    """Concurrent requests on one bucket must increment atomically without lost updates."""
    identifier = f"198.51.100.{uuid.uuid4().int % 200}"
    total_calls = 12
    max_attempts = 5

    def _hit(_: int) -> tuple[bool, int]:
        return auth_rate_limiter.check(
            scope="login",
            identifier=identifier,
            max_attempts=max_attempts,
            window_seconds=60,
        )

    with ThreadPoolExecutor(max_workers=total_calls) as executor:
        results = list(executor.map(_hit, range(total_calls)))

    allowed_calls = [item for item in results if item[0] is True]
    blocked_calls = [item for item in results if item[0] is False]

    assert len(allowed_calls) == max_attempts
    assert len(blocked_calls) == total_calls - max_attempts
    assert all(retry_after >= 1 for _, retry_after in blocked_calls)

    bucket_key = compute_rate_limit_key(
        "login",
        identifier,
        get_settings().effective_rate_limit_secret,
    )
    with get_session_factory()() as db:
        row = db.get(AuthRateLimit, bucket_key)
        assert row is not None
        assert row.attempt_count == total_calls


@pytest.mark.integration
def test_rate_limit_window_expiration_resets_counter() -> None:
    """Expired buckets must atomically reset attempt_count to 1 on the next request."""
    identifier = "203.0.113.77"
    for _ in range(3):
        allowed, retry = auth_rate_limiter.check(
            scope="login",
            identifier=identifier,
            max_attempts=3,
            window_seconds=1,
        )
        assert allowed is True
        assert retry == 0

    blocked, retry_after = auth_rate_limiter.check(
        scope="login",
        identifier=identifier,
        max_attempts=3,
        window_seconds=1,
    )
    assert blocked is False
    assert retry_after >= 1

    time.sleep(1.15)

    allowed_again, retry_again = auth_rate_limiter.check(
        scope="login",
        identifier=identifier,
        max_attempts=3,
        window_seconds=1,
    )
    assert allowed_again is True
    assert retry_again == 0

    bucket_key = compute_rate_limit_key(
        "login",
        identifier,
        get_settings().effective_rate_limit_secret,
    )
    with get_session_factory()() as db:
        row = db.get(AuthRateLimit, bucket_key)
        assert row is not None
        assert row.attempt_count == 1


@pytest.mark.integration
def test_failed_login_persists_counters_and_stores_only_hmac_key() -> None:
    """Failed 401 logins must persist increments across separate sessions and trigger 429."""
    settings = get_settings()
    client_ip = "198.51.100.42"
    email = f"qs_rl_{uuid.uuid4().hex[:10]}@example.com"

    with TestClient(
        app,
        headers={
            "Origin": ALLOWED_ORIGIN,
            "x-vercel-forwarded-for": client_ip,
        },
    ) as client:
        for _ in range(settings.AUTH_RATE_LIMIT_MAX_ATTEMPTS):
            resp = client.post(
                "/api/v1/auth/login",
                json={"email": email, "password": "WrongPassword123"},
            )
            assert resp.status_code == 401

        # Verify persisted DB state before 429: count preserved and raw identifiers absent.
        expected_ip_key = compute_rate_limit_key(
            "login", client_ip, settings.effective_rate_limit_secret
        )
        expected_account_key = compute_rate_limit_key(
            "login_account", email, settings.effective_rate_limit_secret
        )
        with get_session_factory()() as db:
            ip_row = db.get(AuthRateLimit, expected_ip_key)
            acct_row = db.get(AuthRateLimit, expected_account_key)
            assert ip_row is not None
            assert ip_row.attempt_count == settings.AUTH_RATE_LIMIT_MAX_ATTEMPTS
            assert acct_row is not None
            assert acct_row.attempt_count == settings.AUTH_RATE_LIMIT_MAX_ATTEMPTS

            all_keys = db.scalars(select(AuthRateLimit.bucket_key)).all()
            assert all(client_ip not in key and email not in key for key in all_keys)

        throttled = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "WrongPassword123"},
        )
        assert throttled.status_code == 429
        assert int(throttled.headers["retry-after"]) >= 1


@pytest.mark.integration
def test_login_account_rate_limit_blocks_distributed_ips() -> None:
    """Login must also throttle by normalized email across rotating client IPs."""
    settings = get_settings()
    target_email = f"Victim.{uuid.uuid4().hex[:8]}@Example.com"
    normalized = target_email.lower()
    other_email = f"other.{uuid.uuid4().hex[:8]}@example.com"

    with TestClient(app, headers={"Origin": ALLOWED_ORIGIN}) as client:
        for idx in range(settings.AUTH_RATE_LIMIT_ACCOUNT_MAX_ATTEMPTS):
            email_variant = target_email if idx % 2 == 0 else normalized
            resp = client.post(
                "/api/v1/auth/login",
                headers={"x-vercel-forwarded-for": f"203.0.113.{10 + idx}"},
                json={"email": email_variant, "password": "WrongPassword123"},
            )
            assert resp.status_code == 401

        distributed_block = client.post(
            "/api/v1/auth/login",
            headers={"x-vercel-forwarded-for": "203.0.113.200"},
            json={"email": normalized, "password": "WrongPassword123"},
        )
        assert distributed_block.status_code == 429
        assert int(distributed_block.headers["retry-after"]) >= 1

        # Unrelated accounts from a fresh IP remain unaffected.
        other_resp = client.post(
            "/api/v1/auth/login",
            headers={"x-vercel-forwarded-for": "203.0.113.201"},
            json={"email": other_email, "password": "WrongPassword123"},
        )
        assert other_resp.status_code == 401


@pytest.mark.integration
def test_rate_limiter_fails_closed_with_503_on_db_and_secret_errors(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """DB failures or missing prod HMAC secret must fail closed with HTTP 503."""
    with TestClient(app, headers={"Origin": ALLOWED_ORIGIN}) as client:
        def _broken_factory():
            raise SQLAlchemyError("simulated outage")

        monkeypatch.setattr(rate_limit_module, "get_session_factory", _broken_factory)
        db_fail_resp = client.post(
            "/api/v1/auth/login",
            json={"email": "user@example.com", "password": "WrongPassword123"},
        )
        assert db_fail_resp.status_code == 503

    monkeypatch.undo()
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("RATE_LIMIT_SECRET", "")
    get_settings.cache_clear()
    try:
        with TestClient(app, headers={"Origin": ALLOWED_ORIGIN}) as client:
            secret_fail_resp = client.post(
                "/api/v1/auth/login",
                json={"email": "user@example.com", "password": "WrongPassword123"},
            )
            assert secret_fail_resp.status_code == 503
    finally:
        monkeypatch.delenv("APP_ENV", raising=False)
        monkeypatch.delenv("RATE_LIMIT_SECRET", raising=False)
        get_settings.cache_clear()


@pytest.mark.integration
def test_bounded_cleanup_deletes_expired_in_batches_and_is_throttled() -> None:
    """Expired rows must be purged in bounded batches without scanning every request."""
    now = datetime.now(UTC)
    with get_session_factory()() as db:
        for i in range(7):
            db.add(
                AuthRateLimit(
                    bucket_key=f"expired-{i:02d}".ljust(64, "0"),
                    window_started_at=now - timedelta(minutes=10 + i),
                    attempt_count=2,
                    expires_at=now - timedelta(minutes=5 + i),
                )
            )
        for j in range(2):
            db.add(
                AuthRateLimit(
                    bucket_key=f"active-{j:02d}".ljust(64, "0"),
                    window_started_at=now,
                    attempt_count=1,
                    expires_at=now + timedelta(minutes=5),
                )
            )
        db.commit()

    # Subsequent check() within cleanup interval must NOT sweep on every request.
    auth_rate_limiter.check("login", "192.0.2.99", max_attempts=5, window_seconds=60)
    with get_session_factory()() as db:
        total_before = db.scalar(select(func.count(AuthRateLimit.bucket_key)))
        assert total_before == 10

    assert auth_rate_limiter.cleanup_expired(batch_size=3) == 3
    assert auth_rate_limiter.cleanup_expired(batch_size=3) == 3
    assert auth_rate_limiter.cleanup_expired(batch_size=3) == 1
    assert auth_rate_limiter.cleanup_expired(batch_size=3) == 0

    with get_session_factory()() as db:
        remaining = db.scalar(select(func.count(AuthRateLimit.bucket_key)))
        # Only the 2 active seeded rows + 1 check() row remain.
        assert remaining == 3

    # Trigger throttled automatic cleanup once interval elapses.
    with get_session_factory()() as db:
        db.add(
            AuthRateLimit(
                bucket_key="expired-auto".ljust(64, "0"),
                window_started_at=now - timedelta(minutes=2),
                attempt_count=1,
                expires_at=now - timedelta(seconds=10),
            )
        )
        db.commit()

    auth_rate_limiter._last_cleanup_monotonic = time.monotonic() - (
        get_settings().AUTH_RATE_LIMIT_CLEANUP_INTERVAL_SECONDS + 5
    )
    auth_rate_limiter.check("login", "192.0.2.100", max_attempts=5, window_seconds=60)
    with get_session_factory()() as db:
        assert db.get(AuthRateLimit, "expired-auto".ljust(64, "0")) is None
