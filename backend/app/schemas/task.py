"""Pydantic schemas for Slice 2 task management endpoints."""

from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.task import TaskPriority, TaskStatus
from app.schemas.auth import StrictInputModel

TaskSortField = Literal["created_at", "due_date", "priority", "updated_at", "title"]
SortOrder = Literal["asc", "desc"]


def _ensure_utc_datetime(value: datetime) -> datetime:
    """Require timezone-aware datetimes and normalize to UTC."""
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("Datetime must include a timezone offset (e.g. 'Z' or '+00:00').")
    return value.astimezone(UTC)


def _clean_title(value: str) -> str:
    """Trim title and reject whitespace-only values."""
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Title cannot be empty or whitespace.")
    return cleaned


def _clean_description(value: str | None) -> str | None:
    """Trim optional description and normalize empty strings to None."""
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


class TaskCreateRequest(StrictInputModel):
    """Payload for POST /api/v1/tasks."""

    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    priority: TaskPriority = TaskPriority.MEDIUM
    status: TaskStatus = TaskStatus.PENDING
    due_date: datetime | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _clean_title(value)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str | None) -> str | None:
        return _clean_description(value)

    @field_validator("due_date")
    @classmethod
    def validate_due_date(cls, value: datetime | None) -> datetime | None:
        return _ensure_utc_datetime(value) if value is not None else None


class TaskUpdateRequest(StrictInputModel):
    """Payload for PATCH /api/v1/tasks/{task_id}."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    due_date: datetime | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Title cannot be null.")
        return _clean_title(value)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str | None) -> str | None:
        return _clean_description(value)

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: TaskPriority | None) -> TaskPriority:
        if value is None:
            raise ValueError("Priority cannot be null.")
        return value

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: TaskStatus | None) -> TaskStatus:
        if value is None:
            raise ValueError("Status cannot be null.")
        return value

    @field_validator("due_date")
    @classmethod
    def validate_due_date(cls, value: datetime | None) -> datetime | None:
        return _ensure_utc_datetime(value) if value is not None else None


class TaskPublic(BaseModel):
    """Public task representation returned by API endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str | None
    priority: TaskPriority
    status: TaskStatus
    due_date: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class TaskListResponse(BaseModel):
    """Paginated task list response."""

    items: list[TaskPublic]
    total: int
    page: int
    page_size: int
    total_pages: int
