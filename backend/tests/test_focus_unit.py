"""Unit and schema tests for Slice 3 focus session validation and timing math."""

import uuid
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.models.focus_session import FocusSession, FocusSessionStatus, FocusSessionType
from app.schemas.focus import FocusSessionStartRequest
from app.services.focus_service import (
    compute_session_timing,
    finalize_session_duration,
    resolve_default_planned_duration,
)


def test_focus_start_schema_validation_and_mass_assignment() -> None:
    """Start schema validates duration bounds (60..14400) and rejects unknown fields."""
    default_req = FocusSessionStartRequest()
    assert default_req.session_type == FocusSessionType.FOCUS
    assert default_req.planned_duration is None
    assert default_req.task_id is None

    min_valid = FocusSessionStartRequest(
        session_type=FocusSessionType.SHORT_BREAK,
        planned_duration=60,
    )
    max_valid = FocusSessionStartRequest(planned_duration=14400)
    assert min_valid.planned_duration == 60
    assert max_valid.planned_duration == 14400

    for bad_duration in (0, -60, 59, 14401):
        with pytest.raises(ValidationError):
            FocusSessionStartRequest(planned_duration=bad_duration)

    with pytest.raises(ValidationError):
        FocusSessionStartRequest(session_type="ultra_focus")  # type: ignore[arg-type]

    for extra in (
        {"user_id": str(uuid.uuid4())},
        {"status": "completed"},
        {"actual_duration": 9999},
        {"elapsed_seconds": 500},
        {"total_paused_seconds": 100},
        {"started_at": datetime.now(UTC).isoformat()},
    ):
        with pytest.raises(ValidationError):
            FocusSessionStartRequest(**extra)


def test_resolve_default_planned_duration() -> None:
    """Default durations reflect user focus/break preferences and 15-min long break."""
    user = SimpleNamespace(preferred_focus_minutes=45, preferred_break_minutes=10)
    assert resolve_default_planned_duration(FocusSessionType.FOCUS, user) == 2700  # type: ignore[arg-type]
    assert resolve_default_planned_duration(FocusSessionType.SHORT_BREAK, user) == 600  # type: ignore[arg-type]
    assert resolve_default_planned_duration(FocusSessionType.LONG_BREAK, user) == 900  # type: ignore[arg-type]


def test_compute_session_timing_for_active_paused_expired_and_finalized() -> None:
    """Server timing excludes pauses, freezes when paused, and clamps expired remaining time."""
    now = datetime(2026, 12, 2, 12, 0, 0, tzinfo=UTC)

    active = FocusSession(
        user_id=uuid.uuid4(),
        session_type=FocusSessionType.FOCUS.value,
        planned_duration=1500,
        actual_duration=0,
        status=FocusSessionStatus.ACTIVE.value,
        started_at=now - timedelta(seconds=500),
        paused_at=None,
        total_paused_seconds=100,
    )
    assert compute_session_timing(active, now) == (400, 1100, False)

    # Paused session freezes elapsed at (paused_at - started_at - prior_pauses).
    paused = FocusSession(
        user_id=uuid.uuid4(),
        session_type=FocusSessionType.FOCUS.value,
        planned_duration=1500,
        actual_duration=0,
        status=FocusSessionStatus.PAUSED.value,
        started_at=now - timedelta(seconds=900),
        paused_at=now - timedelta(seconds=300),
        total_paused_seconds=100,
    )
    assert compute_session_timing(paused, now) == (500, 1000, False)

    # Expired active session caps elapsed at planned_duration and remaining at 0.
    expired = FocusSession(
        user_id=uuid.uuid4(),
        session_type=FocusSessionType.FOCUS.value,
        planned_duration=1500,
        actual_duration=0,
        status=FocusSessionStatus.ACTIVE.value,
        started_at=now - timedelta(seconds=2400),
        paused_at=None,
        total_paused_seconds=0,
    )
    assert compute_session_timing(expired, now) == (1500, 0, True)

    # Finalized session reports recorded actual_duration and is_expired=False.
    completed = FocusSession(
        user_id=uuid.uuid4(),
        session_type=FocusSessionType.FOCUS.value,
        planned_duration=1500,
        actual_duration=1200,
        status=FocusSessionStatus.COMPLETED.value,
        started_at=now - timedelta(seconds=1500),
        ended_at=now,
        total_paused_seconds=300,
    )
    assert compute_session_timing(completed, now) == (1200, 300, False)


def test_finalize_session_duration_caps_at_planned_and_folds_active_pause() -> None:
    """Stop/complete must fold current pause interval, prevent negatives, and cap at planned."""
    now = datetime(2026, 12, 2, 12, 0, 0, tzinfo=UTC)

    # Stopped while paused after exceeding planned duration.
    paused_overtime = FocusSession(
        user_id=uuid.uuid4(),
        session_type=FocusSessionType.FOCUS.value,
        planned_duration=600,
        actual_duration=0,
        status=FocusSessionStatus.PAUSED.value,
        started_at=now - timedelta(seconds=1000),
        paused_at=now - timedelta(seconds=100),
        total_paused_seconds=50,
    )
    total_paused, actual = finalize_session_duration(paused_overtime, now)
    assert total_paused == 150
    # Raw elapsed = 1000 - 150 = 850s -> capped at planned_duration = 600s.
    assert actual == 600

    # Clock skew safeguard: started_at slightly ahead of now never produces negative duration.
    skewed = FocusSession(
        user_id=uuid.uuid4(),
        session_type=FocusSessionType.FOCUS.value,
        planned_duration=600,
        actual_duration=0,
        status=FocusSessionStatus.ACTIVE.value,
        started_at=now + timedelta(seconds=5),
        paused_at=None,
        total_paused_seconds=0,
    )
    assert finalize_session_duration(skewed, now) == (0, 0)
