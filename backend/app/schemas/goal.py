"""Pydantic schemas for Slice 5 goal management endpoints."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.goal import GoalMetricType, GoalPeriodType, GoalStatus
from app.schemas.auth import StrictInputModel


class GoalCreateRequest(StrictInputModel):
    """Payload for POST /api/v1/goals."""

    title: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    period_type: GoalPeriodType = GoalPeriodType.WEEKLY
    metric_type: GoalMetricType = GoalMetricType.FOCUS_MINUTES
    target_value: int = Field(ge=1, le=100000)
    current_value: int | None = Field(default=None, ge=0, le=1000000)
    start_date: date | None = None
    end_date: date | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Goal title cannot be blank.")
        return stripped

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None

    @model_validator(mode="after")
    def validate_semantics(self) -> "GoalCreateRequest":
        if self.current_value is not None and self.metric_type != GoalMetricType.MANUAL:
            raise ValueError(
                "current_value can only be specified when metric_type is 'manual'."
            )
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class GoalUpdateRequest(StrictInputModel):
    """Payload for PATCH /api/v1/goals/{goal_id}."""

    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    target_value: int | None = Field(default=None, ge=1, le=100000)
    current_value: int | None = Field(default=None, ge=0, le=1000000)
    start_date: date | None = None
    end_date: date | None = None
    status: GoalStatus | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Goal title cannot be blank.")
        return stripped

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None

    @model_validator(mode="after")
    def reject_null_required_fields(self) -> "GoalUpdateRequest":
        for field_name in ("title", "target_value", "start_date", "end_date", "status"):
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null.")
        if "current_value" in self.model_fields_set and self.current_value is None:
            raise ValueError("current_value cannot be null.")
        return self


class GoalPublic(BaseModel):
    """Goal representation with server-calculated progress and expiry status."""

    id: UUID
    title: str
    description: str | None
    period_type: GoalPeriodType
    metric_type: GoalMetricType
    target_value: int
    current_value: int
    progress_percentage: float
    is_expired: bool
    start_date: date
    end_date: date
    status: GoalStatus
    created_at: datetime
    updated_at: datetime


class GoalListResponse(BaseModel):
    """Paginated goal list response."""

    items: list[GoalPublic]
    total: int
    page: int
    page_size: int
    total_pages: int
