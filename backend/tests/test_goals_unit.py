"""Unit and schema validation tests for Slice 5 goals management."""

from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

import pytest
from pydantic import ValidationError

from app.models.goal import GoalPeriodType
from app.schemas.goal import GoalCreateRequest, GoalUpdateRequest
from app.services.goal_service import (
    compute_progress_percentage,
    default_period_dates,
    local_date_range_to_utc_bounds,
    resolve_user_timezone,
)


def test_goal_create_validation_and_mass_assignment() -> None:
    req = GoalCreateRequest(title="  Deep work sprint  ", target_value=300)
    assert req.title == "Deep work sprint"
    assert req.period_type == GoalPeriodType.WEEKLY

    with pytest.raises(ValidationError):
        GoalCreateRequest(
            title="Invalid current value",
            metric_type="focus_minutes",
            target_value=120,
            current_value=50,
        )

    with pytest.raises(ValidationError):
        GoalCreateRequest(title="   ", target_value=10)

    with pytest.raises(ValidationError):
        GoalCreateRequest(
            title="Bad window",
            target_value=10,
            start_date=date(2026, 12, 10),
            end_date=date(2026, 12, 5),
        )

    for forbidden in ("user_id", "id", "created_at", "updated_at"):
        with pytest.raises(ValidationError):
            GoalCreateRequest(
                title="Tamper",
                target_value=10,
                **{forbidden: "x"},  # type: ignore[arg-type]
            )


def test_goal_update_rejects_null_required_and_unknown_fields() -> None:
    with pytest.raises(ValidationError):
        GoalUpdateRequest(title=None)  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        GoalUpdateRequest(status=None)  # type: ignore[arg-type]

    with pytest.raises(ValidationError):
        GoalUpdateRequest(user_id="tamper")  # type: ignore[call-arg]


def test_goal_timezone_bounds_and_progress_math() -> None:
    assert resolve_user_timezone("Invalid/Zone").key == "UTC"
    ny = resolve_user_timezone("America/New_York")

    assert default_period_dates(GoalPeriodType.DAILY, date(2026, 12, 3)) == (
        date(2026, 12, 3),
        date(2026, 12, 3),
    )
    assert default_period_dates(GoalPeriodType.WEEKLY, date(2026, 12, 3)) == (
        date(2026, 11, 30),
        date(2026, 12, 6),
    )
    assert default_period_dates(GoalPeriodType.MONTHLY, date(2026, 2, 15)) == (
        date(2026, 2, 1),
        date(2026, 2, 28),
    )

    start_utc, end_utc = local_date_range_to_utc_bounds(
        date(2026, 12, 3), date(2026, 12, 3), ny
    )
    assert start_utc == datetime(2026, 12, 3, 5, 0, tzinfo=UTC)
    assert end_utc == datetime(2026, 12, 4, 5, 0, tzinfo=UTC)
    assert ny == ZoneInfo("America/New_York")

    assert compute_progress_percentage(0, 0) == 0.0
    assert compute_progress_percentage(30, 100) == 30.0
    assert compute_progress_percentage(150, 100) == 100.0
