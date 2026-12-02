"""Unit and security tests for Argon2id hashing, token generation, and strict schemas."""

import pytest
from pydantic import ValidationError

from app.core.security import (
    constant_time_equals,
    generate_csrf_token,
    generate_session_token,
    hash_password,
    hash_session_token,
    verify_password,
)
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
