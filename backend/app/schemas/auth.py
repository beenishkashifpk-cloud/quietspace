"""Pydantic schemas for Slice 1 authentication endpoints."""

from datetime import datetime
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _validate_password_complexity(password: str) -> str:
    """Enforce baseline password strength rules for QuietSpace accounts."""
    if len(password) < 10:
        raise ValueError("Password must be at least 10 characters long.")
    if len(password) > 128:
        raise ValueError("Password must not exceed 128 characters.")
    if not any(ch.islower() for ch in password):
        raise ValueError("Password must contain at least one lowercase letter.")
    if not any(ch.isupper() for ch in password):
        raise ValueError("Password must contain at least one uppercase letter.")
    if not any(ch.isdigit() for ch in password):
        raise ValueError("Password must contain at least one number.")
    return password


class StrictInputModel(BaseModel):
    """Base input schema that rejects unknown fields to prevent mass assignment."""

    model_config = ConfigDict(extra="forbid")


class RegisterRequest(StrictInputModel):
    """Payload for POST /api/v1/auth/register."""

    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=10, max_length=128)
    timezone: str = Field(default="UTC", max_length=64)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must contain at least 2 non-space characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return _validate_password_complexity(value)

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, value: str) -> str:
        cleaned = value.strip() or "UTC"
        try:
            ZoneInfo(cleaned)
        except ZoneInfoNotFoundError as exc:
            raise ValueError(f"Invalid IANA timezone: {cleaned}") from exc
        return cleaned


class LoginRequest(StrictInputModel):
    """Payload for POST /api/v1/auth/login."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class ChangePasswordRequest(StrictInputModel):
    """Payload for POST /api/v1/auth/change-password."""

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=10, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        return _validate_password_complexity(value)


class UserPublic(BaseModel):
    """Publicly safe user representation (never includes password_hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    email: EmailStr
    timezone: str
    preferred_focus_minutes: int
    preferred_break_minutes: int
    created_at: datetime


class AuthResponse(BaseModel):
    """Authenticated user response paired with the session-bound CSRF token."""

    user: UserPublic
    csrf_token: str


class MessageResponse(BaseModel):
    """Simple status message response."""

    message: str
