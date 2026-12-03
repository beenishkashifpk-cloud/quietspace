"""Unit and schema security tests for Slice 4 distraction logging."""

from datetime import UTC, datetime, timedelta, timezone

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.api.v1.distractions import _normalize_query_datetime
from app.models.distraction import DistractionCategory
from app.schemas.distraction import (
    MAX_DISTRACTION_NOTE_LENGTH,
    DistractionCreateRequest,
)


def test_distraction_create_accepts_all_valid_categories_and_normalizes_note() -> None:
    for category in DistractionCategory:
        req = DistractionCreateRequest(category=category.value, note="  Checking ping  ")
        assert req.category == category
        assert req.note == "Checking ping"

    blank_note = DistractionCreateRequest(category="phone", note="   \t  ")
    assert blank_note.note is None


def test_distraction_create_rejects_invalid_category_long_note_and_mass_assignment() -> None:
    with pytest.raises(ValidationError):
        DistractionCreateRequest(category="email")  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        DistractionCreateRequest(
            category="noise",
            note="a" * (MAX_DISTRACTION_NOTE_LENGTH + 1),
        )

    for forbidden_field in ("user_id", "focus_session_id", "logged_at", "created_at", "id"):
        with pytest.raises(ValidationError):
            DistractionCreateRequest(category="other", **{forbidden_field: "tamper"})  # type: ignore[arg-type]


def test_normalize_query_datetime_requires_timezone_and_converts_utc() -> None:
    assert _normalize_query_datetime(None, "date_from") is None

    with pytest.raises(HTTPException) as exc:
        _normalize_query_datetime(datetime(2026, 12, 3, 12, 0, 0), "date_from")
    assert exc.value.status_code == 422

    plus_two = timezone(timedelta(hours=2))
    local_dt = datetime(2026, 12, 3, 12, 0, 0, tzinfo=plus_two)
    normalized = _normalize_query_datetime(local_dt, "date_from")
    assert normalized == datetime(2026, 12, 3, 10, 0, 0, tzinfo=UTC)
