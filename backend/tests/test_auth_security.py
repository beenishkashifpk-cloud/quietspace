"""Unit and security tests for Argon2id hashing, token generation, and strict schemas."""

import hashlib

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.v1 import health as health_module
from app.core.config import get_settings
from app.core.rate_limit import compute_rate_limit_key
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


def test_rate_limit_key_uses_hmac_sha256_and_hides_identifiers() -> None:
    """Rate-limit keys must use keyed HMAC-SHA256 rather than plain SHA-256."""
    secret = "a-test-secret-with-at-least-32-characters"
    identifier = "203.0.113.45"
    key = compute_rate_limit_key("login", identifier, secret)
    plain_sha = hashlib.sha256(f"login:{identifier}".encode()).hexdigest()

    assert len(key) == 64
    assert key != plain_sha
    assert identifier not in key
    assert key != compute_rate_limit_key("login", identifier, "different-secret-at-least-32-chars")
    assert key != compute_rate_limit_key("register", identifier, secret)


def test_production_requires_strong_rate_limit_secret(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Production mode must fail closed when RATE_LIMIT_SECRET is missing or short."""
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("RATE_LIMIT_SECRET", "")
    get_settings.cache_clear()
    try:
        with pytest.raises(RuntimeError, match="RATE_LIMIT_SECRET"):
            _ = get_settings().effective_rate_limit_secret

        monkeypatch.setenv("RATE_LIMIT_SECRET", "short-secret")
        get_settings.cache_clear()
        with pytest.raises(RuntimeError, match="RATE_LIMIT_SECRET"):
            _ = get_settings().effective_rate_limit_secret

        monkeypatch.setenv("RATE_LIMIT_SECRET", "s" * 32)
        get_settings.cache_clear()
        assert get_settings().effective_rate_limit_secret == "s" * 32
    finally:
        monkeypatch.delenv("APP_ENV", raising=False)
        monkeypatch.delenv("RATE_LIMIT_SECRET", raising=False)
        get_settings.cache_clear()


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
