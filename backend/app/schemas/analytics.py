"""Pydantic schemas for Slice 6 real-data Focus Intelligence analytics."""

from datetime import date
from typing import Literal

from pydantic import BaseModel

from app.models.distraction import DistractionCategory


class ProductiveHourWindow(BaseModel):
    """Peak local-time hour bucket weighted by completed focus duration."""

    hour_start: int
    label: str
    focus_seconds: int
    session_count: int


class TopDistractionInsight(BaseModel):
    """Most frequent distraction category across user history."""

    category: DistractionCategory
    count: int
    share_percentage: float


class WeekOverWeekComparison(BaseModel):
    """Current local week vs previous full local week focus comparison."""

    current_week_seconds: int
    previous_week_seconds: int
    delta_seconds: int
    percentage_change: float | None
    is_current_week_partial: bool
    status: Literal[
        "insufficient_baseline",
        "ahead",
        "behind",
        "matched",
    ]


class PlannedVsCompletedTasks(BaseModel):
    """Task workload breakdown explicitly separating cancelled tasks."""

    total_tasks: int
    eligible_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    cancelled_tasks: int


class AnalyticsOverviewResponse(BaseModel):
    """All 12 core Focus Intelligence metrics computed strictly from persisted DB rows."""

    timezone: str
    total_focus_seconds: int
    total_focus_sessions: int
    average_session_seconds: int
    daily_focus_seconds: int
    weekly_focus_seconds: int
    monthly_focus_seconds: int
    task_completion_rate: float
    goal_completion_rate: float
    active_goals_count: int
    completed_goals_count: int
    most_productive_hour_window: ProductiveHourWindow | None
    most_common_distraction: TopDistractionInsight | None
    focus_consistency_days: int
    consistency_window_days: int
    current_streak_days: int
    week_over_week_comparison: WeekOverWeekComparison
    planned_vs_completed_tasks: PlannedVsCompletedTasks


class DailyAnalyticsPoint(BaseModel):
    """Single local calendar day summary."""

    date: date
    focus_seconds: int
    session_count: int
    completed_tasks: int
    distraction_count: int


class DailyAnalyticsResponse(BaseModel):
    """Time-series response for GET /api/v1/analytics/daily."""

    timezone: str
    days: int
    items: list[DailyAnalyticsPoint]


class WeeklyAnalyticsPoint(BaseModel):
    """Single Monday–Sunday local week summary."""

    week_start: date
    week_end: date
    focus_seconds: int
    session_count: int
    completed_tasks: int
    distraction_count: int
    is_partial: bool


class WeeklyAnalyticsResponse(BaseModel):
    """Time-series response for GET /api/v1/analytics/weekly."""

    timezone: str
    weeks: int
    items: list[WeeklyAnalyticsPoint]


class MonthlyAnalyticsPoint(BaseModel):
    """Single local calendar month summary."""

    month_key: str
    label: str
    focus_seconds: int
    session_count: int
    completed_tasks: int
    distraction_count: int
    is_partial: bool


class MonthlyAnalyticsResponse(BaseModel):
    """Time-series response for GET /api/v1/analytics/monthly."""

    timezone: str
    months: int
    items: list[MonthlyAnalyticsPoint]


class DistractionCategoryStat(BaseModel):
    """Aggregated distraction category share within a window."""

    category: DistractionCategory
    count: int
    percentage: float


class DistractionDailyPoint(BaseModel):
    """Daily distraction total for chart plotting."""

    date: date
    count: int


class DistractionAnalyticsResponse(BaseModel):
    """Breakdown response for GET /api/v1/analytics/distractions."""

    timezone: str
    days: int
    total_distractions: int
    focus_sessions_in_window: int
    distractions_per_session: float | None
    categories: list[DistractionCategoryStat]
    daily_trend: list[DistractionDailyPoint]
