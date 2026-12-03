"""Pydantic schemas for Slice 7 user profile, preferences, and account deletion."""

from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import EmailStr, Field, field_validator, model_validator

from app.schemas.auth import StrictInputModel


class UserProfileUpdateRequest(StrictInputModel):
    """Payload for PATCH /api/v1/users/me."""

    name: str | None = Field(default=None, min_length=2, max_length=100)
    email: EmailStr | None = None
    current_password: str | None = Field(default=None, min_length=1, max_length=256)
    timezone: str | None = Field(default=None, min_length=1, max_length=64)
    preferred_focus_minutes: int | None = Field(default=None, ge=1, le=180)
    preferred_break_minutes: int | None = Field(default=None, ge=1, le=60)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Name must be at least 2 characters.")
        return stripped

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr | None) -> str | None:
        if value is None:
            return None
        return str(value).strip().lower()

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        try:
            ZoneInfo(stripped)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError("Invalid IANA timezone identifier.") from exc
        return stripped

    @model_validator(mode="after")
    def reject_null_required_fields(self) -> "UserProfileUpdateRequest":
        for field_name in (
            "name",
            "email",
            "timezone",
            "preferred_focus_minutes",
            "preferred_break_minutes",
        ):
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null.")
        return self


class UserDeleteRequest(StrictInputModel):
    """Payload for password-confirmed DELETE /api/v1/users/me."""

    current_password: str = Field(min_length=1, max_length=256)
