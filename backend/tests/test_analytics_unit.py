"""Unit tests for Focus Intelligence Engine math, streaks, and week-over-week comparison."""

from datetime import date

from app.services.analytics_service import (
    _compute_current_streak,
    _subtract_months,
    compute_week_comparison,
)


def test_subtract_months_handles_year_boundaries() -> None:
    assert _subtract_months(2026, 3, 2) == (2026, 1)
    assert _subtract_months(2026, 1, 1) == (2025, 12)
    assert _subtract_months(2026, 2, 14) == (2024, 12)


def test_compute_current_streak_handles_today_yesterday_and_gaps() -> None:
    today = date(2026, 12, 3)
    assert _compute_current_streak(set(), today) == 0
    assert _compute_current_streak({date(2026, 12, 1)}, today) == 0
    assert _compute_current_streak(
        {date(2026, 12, 1), date(2026, 12, 2), date(2026, 12, 3)}, today
    ) == 3
    assert _compute_current_streak(
        {date(2026, 12, 1), date(2026, 12, 2)}, today
    ) == 2


def test_compute_week_comparison_handles_empty_baseline_and_partial_weeks() -> None:
    insufficient = compute_week_comparison(
        1800,
        0,
        today_local=date(2026, 12, 3),
        current_week_end=date(2026, 12, 6),
    )
    assert insufficient.status == "insufficient_baseline"
    assert insufficient.percentage_change is None
    assert insufficient.is_current_week_partial is True

    ahead = compute_week_comparison(
        3000,
        2000,
        today_local=date(2026, 12, 3),
        current_week_end=date(2026, 12, 6),
    )
    assert ahead.status == "ahead"
    assert ahead.delta_seconds == 1000
    assert ahead.percentage_change == 50.0
    assert ahead.is_current_week_partial is True

    behind_full = compute_week_comparison(
        1500,
        2000,
        today_local=date(2026, 12, 6),
        current_week_end=date(2026, 12, 6),
    )
    assert behind_full.status == "behind"
    assert behind_full.percentage_change == -25.0
    assert behind_full.is_current_week_partial is False

    matched = compute_week_comparison(
        2000,
        2000,
        today_local=date(2026, 12, 6),
        current_week_end=date(2026, 12, 6),
    )
    assert matched.status == "matched"
    assert matched.percentage_change == 0.0
