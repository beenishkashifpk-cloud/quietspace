"""Unit and schema security tests for Slice 2 task management."""

from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from app.models.task import TaskPriority, TaskStatus
from app.schemas.task import TaskCreateRequest, TaskUpdateRequest
from app.services.task_service import escape_like_pattern, resolve_completed_at


def test_task_create_defaults_and_whitespace_normalization() -> None:
    """Create schema should apply default priority/status and trim fields."""
    payload = TaskCreateRequest(title="  Study Calculus  ", description="   ")
    assert payload.title == "Study Calculus"
    assert payload.description is None
    assert payload.priority == TaskPriority.MEDIUM
    assert payload.status == TaskStatus.PENDING
    assert payload.due_date is None


def test_task_create_rejects_mass_assignment_and_invalid_inputs() -> None:
    """Unknown fields, blank titles, invalid enums, and naive datetimes must fail."""
    for extra_kwargs in (
        {"user_id": "11111111-1111-1111-1111-111111111111"},
        {"completed_at": "2026-12-02T12:00:00Z"},
        {"created_at": "2026-12-02T12:00:00Z"},
        {"updated_at": "2026-12-02T12:00:00Z"},
        {"id": "11111111-1111-1111-1111-111111111111"},
    ):
        with pytest.raises(ValidationError):
            TaskCreateRequest(title="Valid Title", **extra_kwargs)

    with pytest.raises(ValidationError):
        TaskCreateRequest(title="   ")

    with pytest.raises(ValidationError):
        TaskCreateRequest(title="Valid", priority="critical")  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        TaskCreateRequest(title="Valid", status="done")  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        TaskCreateRequest(title="Valid", due_date=datetime(2026, 12, 5, 10, 0))


def test_task_update_rejects_unknown_fields_and_null_required_fields() -> None:
    """Update schema must forbid mass assignment and nulling non-nullable columns."""
    with pytest.raises(ValidationError):
        TaskUpdateRequest(completed_at="2026-12-02T12:00:00Z")  # type: ignore[call-arg]

    with pytest.raises(ValidationError):
        TaskUpdateRequest(title=None)

    with pytest.raises(ValidationError):
        TaskUpdateRequest(priority=None)

    with pytest.raises(ValidationError):
        TaskUpdateRequest(status=None)

    # Clearing nullable fields explicitly is allowed.
    clearing = TaskUpdateRequest(description=None, due_date=None)
    assert "description" in clearing.model_fields_set
    assert "due_date" in clearing.model_fields_set


def test_resolve_completed_at_transitions() -> None:
    """completed_at is set on completion and cleared on pending/in_progress/cancelled."""
    first = resolve_completed_at(TaskStatus.COMPLETED, None)
    assert first is not None
    assert first.tzinfo == UTC

    # Preserved when remaining completed.
    preserved = resolve_completed_at(TaskStatus.COMPLETED, first)
    assert preserved == first

    # Cleared on reopen or cancel.
    assert resolve_completed_at(TaskStatus.PENDING, first) is None
    assert resolve_completed_at(TaskStatus.IN_PROGRESS, first) is None
    assert resolve_completed_at(TaskStatus.CANCELLED, first) is None


def test_escape_like_pattern_escapes_wildcards() -> None:
    """SQL LIKE wildcards must be escaped before wrapping in %...%."""
    assert escape_like_pattern("100%_done\\now") == "100\\%\\_done\\\\now"
