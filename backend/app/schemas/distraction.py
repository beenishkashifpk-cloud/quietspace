"""Pydantic schemas for Slice 4 distraction logging endpoints."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.models.distraction import DistractionCategory
from app.models.focus_session import FocusSessionType
from app.schemas.auth import StrictInputModel

MAX_DISTRACTION_NOTE_LENGTH = 500


class DistractionCreateRequest(StrictInputModel):
    """Payload for POST /api/v1/focus/{session_id}/distractions."""

    category: DistractionCategory
    note: str | None = Field(default=None, max_length=MAX_DISTRACTION_NOTE_LENGTH)

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            return None
        if len(stripped) > MAX_DISTRACTION_NOTE_LENGTH:
            raise ValueError(
                f"Note cannot exceed {MAX_DISTRACTION_NOTE_LENGTH} characters."
            )
        return stripped


class DistractionPublic(BaseModel):
    """Public distraction representation with optional parent session context."""

    id: UUID
    focus_session_id: UUID
    session_type: FocusSessionType | None = None
    task_title: str | None = None
    category: DistractionCategory
    note: str | None
    logged_at: datetime
    created_at: datetime


class DistractionCategoryCount(BaseModel):
    """Per-category summary count scoped to the user and active date/session filters."""

    category: DistractionCategory
    count: int


class DistractionListResponse(BaseModel):
    """Paginated distraction list with category breakdown counts."""

    items: list[DistractionPublic]
    total: int
    page: int
    page_size: int
    total_pages: int
    category_counts: list[DistractionCategoryCount]
