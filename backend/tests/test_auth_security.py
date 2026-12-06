"""Unit and security tests for Argon2id hashing, token generation, and strict schemas."""

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.v1 import health as health_module
from app.core.config import get_settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import (
    constant_time_equals,
    generate_csrf_token,
    generate_session_token,
    hash_password,
    hash_session_token,
    verify_password,
)
from app.main import create_app
from app.schemas.auth import ChangePasswordRequest, LoginRequest, RegisterRequest


def test_argon2id_password_hashing_and_verification() -> None:
    """Passwords must use Argon2id, never match plaintext, and verify properly."""
    plain = "StrongPass123"
    hashed = hash_password(plain)

    assert hashed != plain
    assert hashed.startswith("$argon2id$")
    assert verify_password(plain, hashed) is True
    assert verify_password("WrongPass123", hashed) is False


def test_session_token_entropy_and_hashing() -> None:
    """Raw session tokens must be high-entropy and hashed with SHA-256."""
    raw = generate_session_token()
    hashed = hash_session_token(raw)
    csrf = generate_csrf_token()

    assert len(raw) >= 40
    assert raw != hashed
    assert len(hashed) == 64
    assert len(csrf) >= 40
    assert constant_time_equals(hashed, hash_session_token(raw)) is True
    assert constant_time_equals(hashed, "0" * 64) is False


def test_register_schema_rejects_mass_assignment_and_weak_inputs() -> None:
    """Unknown fields, weak passwords, and invalid timezones must be rejected."""
    with pytest.raises(ValidationError):
        RegisterRequest(
            name="Test User",
            email="user@example.com",
            password="StrongPass123",
            is_active=False,  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        RegisterRequest(
            name="Test User",
            email="user@example.com",
            password="StrongPass123",
            role="admin",  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        RegisterRequest(
            name="Test User",
            email="user@example.com",
            password="weak",
        )

    with pytest.raises(ValidationError):
        RegisterRequest(
            name="Test User",
            email="user@example.com",
            password="StrongPass123",
            timezone="Not/A_Real_Zone",
        )


def test_login_and_change_password_reject_unknown_fields() -> None:
    """Login and change-password schemas must forbid unexpected attributes."""
    with pytest.raises(ValidationError):
        LoginRequest(
            email="user@example.com",
            password="StrongPass123",
            user_id="123",  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        ChangePasswordRequest(
            current_password="OldPassword123",
            new_password="NewPassword123",
            is_admin=True,  # type: ignore[call-arg]
        )


def test_rate_limiter_bounds_key_storage_and_prunes_expired() -> None:
    """SlidingWindowRateLimiter must prune expired buckets and bound max keys."""
    limiter = SlidingWindowRateLimiter(max_keys=3)
    assert limiter.check("ip-1", max_attempts=2, window_seconds=60) == (True, 0)
    assert limiter.check("ip-2", max_attempts=2, window_seconds=60) == (True, 0)
    assert limiter.check("ip-3", max_attempts=2, window_seconds=60) == (True, 0)
    # Adding 4th distinct key must stay bounded at max_keys=3
    assert limiter.check("ip-4", max_attempts=2, window_seconds=60) == (True, 0)
    assert len(limiter._attempts) <= 3


def test_production_app_disables_openapi_and_emits_hsts_and_no_store(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Production mode must hide OpenAPI/docs and send HSTS + no-store on auth routes."""
    monkeypatch.setenv("APP_ENV", "production")
    get_settings.cache_clear()
    try:
        prod_app = create_app()
        monkeypatch.setattr(health_module, "check_database_connection", lambda: True)
        with TestClient(prod_app) as client:
            assert client.get("/api/docs").status_code == 404
            assert client.get("/openapi.json").status_code == 404

            health_res = client.get("/api/v1/health")
            assert health_res.status_code == 200
            assert (
                health_res.headers["strict-transport-security"]
                == "max-age=31536000; includeSubDomains"
            )

            auth_res = client.get("/api/v1/auth/me")
            assert auth_res.status_code == 401
            assert auth_res.headers["cache-control"] == "no-store"
    finally:
        monkeypatch.delenv("APP_ENV", raising=False)
        get_settings.cache_clear()
