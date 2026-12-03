"""Pydantic schemas for Slice 3 focus session management endpoints."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.focus_session import FocusSessionStatus, FocusSessionType
from app.schemas.auth import StrictInputModel

MIN_PLANNED_DURATION_SECONDS = 60
MAX_PLANNED_DURATION_SECONDS = 14400
LONG_BREAK_DEFAULT_SECONDS = 15 * 60


class FocusSessionStartRequest(StrictInputModel):
    """Payload for POST /api/v1/focus/start."""

    session_type: FocusSessionType = FocusSessionType.FOCUS
    planned_duration: int | None = Field(
        default=None,
        ge=MIN_PLANNED_DURATION_SECONDS,
        le=MAX_PLANNED_DURATION_SECONDS,
    )
    task_id: UUID | None = None


class FocusSessionPublic(BaseModel):
    """Server-authoritative focus session representation with live timing fields."""

    id: UUID
    task_id: UUID | None
    task_title: str | None
    session_type: FocusSessionType
    planned_duration: int
    actual_duration: int
    status: FocusSessionStatus
    started_at: datetime
    paused_at: datetime | None
    total_paused_seconds: int
    ended_at: datetime | None
    created_at: datetime
    updated_at: datetime
    elapsed_seconds: int
    remaining_seconds: int
    is_expired: bool
    server_now: datetime


class FocusSessionListResponse(BaseModel):
    """Paginated focus session history response."""

    items: list[FocusSessionPublic]
    total: int
    page: int
    page_size: int
    total_pages: int
