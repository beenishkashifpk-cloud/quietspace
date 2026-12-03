"""Focus Intelligence Engine computing real metrics from PostgreSQL in user IANA time."""

import calendar
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.distraction import Distraction, DistractionCategory
from app.models.focus_session import FocusSession, FocusSessionStatus, FocusSessionType
from app.models.goal import Goal, GoalStatus
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.analytics import (
    AnalyticsOverviewResponse,
    DailyAnalyticsPoint,
    DailyAnalyticsResponse,
    DistractionAnalyticsResponse,
    DistractionCategoryStat,
    DistractionDailyPoint,
    MonthlyAnalyticsPoint,
    MonthlyAnalyticsResponse,
    PlannedVsCompletedTasks,
    ProductiveHourWindow,
    TopDistractionInsight,
    WeeklyAnalyticsPoint,
    WeeklyAnalyticsResponse,
    WeekOverWeekComparison,
)
from app.services.goal_service import (
    local_date_range_to_utc_bounds,
    resolve_user_timezone,
)

CONSISTENCY_WINDOW_DAYS = 30


def _subtract_months(year: int, month: int, delta: int) -> tuple[int, int]:
    """Return (year, month) shifted backward by `delta` calendar months."""
    total_months = year * 12 + (month - 1) - delta
    next_year = total_months // 12
    next_month = (total_months % 12) + 1
    return next_year, next_month


def _compute_current_streak(active_dates: set[date], today_local: date) -> int:
    """Count consecutive focus days ending today (or yesterday if today not started)."""
    cursor = today_local
    if cursor not in active_dates:
        cursor = today_local - timedelta(days=1)
        if cursor not in active_dates:
            return 0
    streak = 0
    while cursor in active_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _sum_focus_window(
    db: Session,
    user_id: UUID,
    start_utc: datetime,
    end_exclusive_utc: datetime,
) -> int:
    """Sum finalized `'focus'` session actual_duration inside `[start_utc, end_exclusive_utc)`."""
    effective_ts = func.coalesce(FocusSession.ended_at, FocusSession.started_at)
    total = db.scalar(
        select(func.coalesce(func.sum(FocusSession.actual_duration), 0)).where(
            FocusSession.user_id == user_id,
            FocusSession.session_type == FocusSessionType.FOCUS.value,
            FocusSession.status.in_(
                [
                    FocusSessionStatus.COMPLETED.value,
                    FocusSessionStatus.STOPPED.value,
                ]
            ),
            effective_ts >= start_utc,
            effective_ts < end_exclusive_utc,
        )
    )
    return int(total or 0)


def _load_window_activity(
    db: Session,
    user_id: UUID,
    start_date: date,
    end_date: date,
    tz: ZoneInfo,
) -> tuple[
    dict[date, tuple[int, int]],
    dict[date, int],
    dict[date, int],
]:
    """Fetch finalized focus sessions, completed tasks, and distractions grouped by local day."""
    start_utc, end_exclusive_utc = local_date_range_to_utc_bounds(
        start_date, end_date, tz
    )

    effective_ts = func.coalesce(FocusSession.ended_at, FocusSession.started_at)
    focus_rows = db.execute(
        select(effective_ts, FocusSession.actual_duration).where(
            FocusSession.user_id == user_id,
            FocusSession.session_type == FocusSessionType.FOCUS.value,
            FocusSession.status.in_(
                [
                    FocusSessionStatus.COMPLETED.value,
                    FocusSessionStatus.STOPPED.value,
                ]
            ),
            effective_ts >= start_utc,
            effective_ts < end_exclusive_utc,
        )
    ).all()

    focus_by_day: dict[date, tuple[int, int]] = defaultdict(lambda: (0, 0))
    for ts, duration in focus_rows:
        local_day = ts.astimezone(tz).date()
        prev_secs, prev_cnt = focus_by_day[local_day]
        focus_by_day[local_day] = (prev_secs + int(duration or 0), prev_cnt + 1)

    task_rows = db.scalars(
        select(Task.completed_at).where(
            Task.user_id == user_id,
            Task.status == TaskStatus.COMPLETED.value,
            Task.completed_at.is_not(None),
            Task.completed_at >= start_utc,
            Task.completed_at < end_exclusive_utc,
        )
    ).all()
    tasks_by_day: dict[date, int] = defaultdict(int)
    for completed_at in task_rows:
        if completed_at is not None:
            tasks_by_day[completed_at.astimezone(tz).date()] += 1

    dist_rows = db.scalars(
        select(Distraction.logged_at).where(
            Distraction.user_id == user_id,
            Distraction.logged_at >= start_utc,
            Distraction.logged_at < end_exclusive_utc,
        )
    ).all()
    dist_by_day: dict[date, int] = defaultdict(int)
    for logged_at in dist_rows:
        dist_by_day[logged_at.astimezone(tz).date()] += 1

    return focus_by_day, tasks_by_day, dist_by_day


def compute_week_comparison(
    current_week_seconds: int,
    previous_week_seconds: int,
    *,
    today_local: date,
    current_week_end: date,
) -> WeekOverWeekComparison:
    """Compare current week vs prior week safely without inflating zero baselines."""
    is_partial = today_local < current_week_end
    delta = current_week_seconds - previous_week_seconds
    if previous_week_seconds <= 0:
        return WeekOverWeekComparison(
            current_week_seconds=current_week_seconds,
            previous_week_seconds=previous_week_seconds,
            delta_seconds=delta,
            percentage_change=None,
            is_current_week_partial=is_partial,
            status="insufficient_baseline",
        )

    pct = round((delta / previous_week_seconds) * 100.0, 1)
    if delta > 0:
        comp_status = "ahead"
    elif delta < 0:
        comp_status = "behind"
    else:
        comp_status = "matched"

    return WeekOverWeekComparison(
        current_week_seconds=current_week_seconds,
        previous_week_seconds=previous_week_seconds,
        delta_seconds=delta,
        percentage_change=pct,
        is_current_week_partial=is_partial,
        status=comp_status,
    )


def get_analytics_overview(
    db: Session,
    user: User,
    *,
    now_utc: datetime | None = None,
) -> AnalyticsOverviewResponse:
    """Compute all 12 core Focus Intelligence metrics for the authenticated user."""
    tz = resolve_user_timezone(user.timezone)
    ref_now = (now_utc or datetime.now(UTC)).astimezone(tz)
    today_local = ref_now.date()

    # 1-3: Lifetime finalized focus totals (excluding break sessions)
    focus_rows = db.execute(
        select(
            FocusSession.started_at,
            FocusSession.ended_at,
            FocusSession.actual_duration,
        ).where(
            FocusSession.user_id == user.id,
            FocusSession.session_type == FocusSessionType.FOCUS.value,
            FocusSession.status.in_(
                [
                    FocusSessionStatus.COMPLETED.value,
                    FocusSessionStatus.STOPPED.value,
                ]
            ),
        )
    ).all()

    total_focus_seconds = 0
    total_focus_sessions = len(focus_rows)
    hour_buckets: dict[int, tuple[int, int]] = defaultdict(lambda: (0, 0))
    consistency_start = today_local - timedelta(days=CONSISTENCY_WINDOW_DAYS - 1)
    active_dates_all: set[date] = set()
    active_dates_window: set[date] = set()

    for started_at, ended_at, duration in focus_rows:
        dur = int(duration or 0)
        total_focus_seconds += dur
        local_start = started_at.astimezone(tz)
        local_effective = (ended_at or started_at).astimezone(tz).date()

        if dur > 0:
            active_dates_all.add(local_effective)
            if consistency_start <= local_effective <= today_local:
                active_dates_window.add(local_effective)

            prev_sec, prev_cnt = hour_buckets[local_start.hour]
            hour_buckets[local_start.hour] = (prev_sec + dur, prev_cnt + 1)

    avg_session_seconds = (
        round(total_focus_seconds / total_focus_sessions)
        if total_focus_sessions > 0
        else 0
    )

    # 4-6 & 11: Daily, weekly, monthly & week-over-week windows in user's local timezone
    day_start_utc, day_end_utc = local_date_range_to_utc_bounds(
        today_local, today_local, tz
    )
    daily_focus_seconds = _sum_focus_window(db, user.id, day_start_utc, day_end_utc)

    week_start = today_local - timedelta(days=today_local.weekday())
    week_end = week_start + timedelta(days=6)
    wk_start_utc, wk_end_utc = local_date_range_to_utc_bounds(week_start, week_end, tz)
    weekly_focus_seconds = _sum_focus_window(db, user.id, wk_start_utc, wk_end_utc)

    prev_week_start = week_start - timedelta(days=7)
    prev_week_end = week_start - timedelta(days=1)
    prev_wk_start_utc, prev_wk_end_utc = local_date_range_to_utc_bounds(
        prev_week_start, prev_week_end, tz
    )
    previous_week_seconds = _sum_focus_window(
        db, user.id, prev_wk_start_utc, prev_wk_end_utc
    )

    month_last_day = calendar.monthrange(today_local.year, today_local.month)[1]
    month_start = date(today_local.year, today_local.month, 1)
    month_end = date(today_local.year, today_local.month, month_last_day)
    mo_start_utc, mo_end_utc = local_date_range_to_utc_bounds(
        month_start, month_end, tz
    )
    monthly_focus_seconds = _sum_focus_window(db, user.id, mo_start_utc, mo_end_utc)

    # 7 & 12: Tasks planned vs completed (cancelled excluded from denominator)
    task_counts_rows = db.execute(
        select(Task.status, func.count(Task.id))
        .where(Task.user_id == user.id)
        .group_by(Task.status)
    ).all()
    task_map = {str(st): int(cnt) for st, cnt in task_counts_rows}
    completed_tasks = task_map.get(TaskStatus.COMPLETED.value, 0)
    pending_tasks = task_map.get(TaskStatus.PENDING.value, 0)
    in_progress_tasks = task_map.get(TaskStatus.IN_PROGRESS.value, 0)
    cancelled_tasks = task_map.get(TaskStatus.CANCELLED.value, 0)
    total_tasks = completed_tasks + pending_tasks + in_progress_tasks + cancelled_tasks
    eligible_tasks = total_tasks - cancelled_tasks
    task_completion_rate = (
        round((completed_tasks / eligible_tasks) * 100.0, 1)
        if eligible_tasks > 0
        else 0.0
    )

    # 8: Goals completion rate (excluding archived goals from denominator)
    goal_counts_rows = db.execute(
        select(Goal.status, func.count(Goal.id))
        .where(Goal.user_id == user.id)
        .group_by(Goal.status)
    ).all()
    goal_map = {str(st): int(cnt) for st, cnt in goal_counts_rows}
    active_goals_count = goal_map.get(GoalStatus.ACTIVE.value, 0)
    completed_goals_count = goal_map.get(GoalStatus.COMPLETED.value, 0)
    non_archived_goals = active_goals_count + completed_goals_count
    goal_completion_rate = (
        round((completed_goals_count / non_archived_goals) * 100.0, 1)
        if non_archived_goals > 0
        else 0.0
    )

    # 9: Most productive hour window
    most_productive_hour_window: ProductiveHourWindow | None = None
    if hour_buckets:
        best_hour, (best_secs, best_cnt) = max(
            hour_buckets.items(),
            key=lambda item: (item[1][0], item[1][1], -item[0]),
        )
        next_hour = (best_hour + 1) % 24
        most_productive_hour_window = ProductiveHourWindow(
            hour_start=best_hour,
            label=f"{best_hour:02d}:00–{next_hour:02d}:00",
            focus_seconds=best_secs,
            session_count=best_cnt,
        )

    # 10: Most common distraction
    dist_rows = db.execute(
        select(Distraction.category, func.count(Distraction.id))
        .where(Distraction.user_id == user.id)
        .group_by(Distraction.category)
    ).all()
    most_common_distraction: TopDistractionInsight | None = None
    if dist_rows:
        total_dist = sum(int(cnt) for _, cnt in dist_rows)
        top_cat, top_cnt = max(dist_rows, key=lambda r: (int(r[1]), str(r[0])))
        most_common_distraction = TopDistractionInsight(
            category=DistractionCategory(top_cat),
            count=int(top_cnt),
            share_percentage=round((int(top_cnt) / total_dist) * 100.0, 1)
            if total_dist > 0
            else 0.0,
        )

    return AnalyticsOverviewResponse(
        timezone=tz.key,
        total_focus_seconds=total_focus_seconds,
        total_focus_sessions=total_focus_sessions,
        average_session_seconds=avg_session_seconds,
        daily_focus_seconds=daily_focus_seconds,
        weekly_focus_seconds=weekly_focus_seconds,
        monthly_focus_seconds=monthly_focus_seconds,
        task_completion_rate=task_completion_rate,
        goal_completion_rate=goal_completion_rate,
        active_goals_count=active_goals_count,
        completed_goals_count=completed_goals_count,
        most_productive_hour_window=most_productive_hour_window,
        most_common_distraction=most_common_distraction,
        focus_consistency_days=len(active_dates_window),
        consistency_window_days=CONSISTENCY_WINDOW_DAYS,
        current_streak_days=_compute_current_streak(active_dates_all, today_local),
        week_over_week_comparison=compute_week_comparison(
            weekly_focus_seconds,
            previous_week_seconds,
            today_local=today_local,
            current_week_end=week_end,
        ),
        planned_vs_completed_tasks=PlannedVsCompletedTasks(
            total_tasks=total_tasks,
            eligible_tasks=eligible_tasks,
            completed_tasks=completed_tasks,
            pending_tasks=pending_tasks,
            in_progress_tasks=in_progress_tasks,
            cancelled_tasks=cancelled_tasks,
        ),
    )


def get_daily_analytics(
    db: Session,
    user: User,
    *,
    days: int = 14,
    now_utc: datetime | None = None,
) -> DailyAnalyticsResponse:
    """Return continuous local-date daily breakdown for charting."""
    tz = resolve_user_timezone(user.timezone)
    today_local = (now_utc or datetime.now(UTC)).astimezone(tz).date()
    start_date = today_local - timedelta(days=days - 1)

    focus_by_day, tasks_by_day, dist_by_day = _load_window_activity(
        db, user.id, start_date, today_local, tz
    )

    items: list[DailyAnalyticsPoint] = []
    for offset in range(days):
        day = start_date + timedelta(days=offset)
        f_secs, f_cnt = focus_by_day.get(day, (0, 0))
        items.append(
            DailyAnalyticsPoint(
                date=day,
                focus_seconds=f_secs,
                session_count=f_cnt,
                completed_tasks=tasks_by_day.get(day, 0),
                distraction_count=dist_by_day.get(day, 0),
            )
        )

    return DailyAnalyticsResponse(timezone=tz.key, days=days, items=items)


def get_weekly_analytics(
    db: Session,
    user: User,
    *,
    weeks: int = 8,
    now_utc: datetime | None = None,
) -> WeeklyAnalyticsResponse:
    """Return continuous Monday–Sunday weekly breakdown ending with current week."""
    tz = resolve_user_timezone(user.timezone)
    today_local = (now_utc or datetime.now(UTC)).astimezone(tz).date()
    current_week_start = today_local - timedelta(days=today_local.weekday())
    first_week_start = current_week_start - timedelta(weeks=weeks - 1)
    last_week_end = current_week_start + timedelta(days=6)

    focus_by_day, tasks_by_day, dist_by_day = _load_window_activity(
        db, user.id, first_week_start, last_week_end, tz
    )

    items: list[WeeklyAnalyticsPoint] = []
    for idx in range(weeks):
        wk_start = first_week_start + timedelta(weeks=idx)
        wk_end = wk_start + timedelta(days=6)
        secs = 0
        sess_cnt = 0
        task_cnt = 0
        dist_cnt = 0
        for d_off in range(7):
            day = wk_start + timedelta(days=d_off)
            d_secs, d_cnt = focus_by_day.get(day, (0, 0))
            secs += d_secs
            sess_cnt += d_cnt
            task_cnt += tasks_by_day.get(day, 0)
            dist_cnt += dist_by_day.get(day, 0)
        items.append(
            WeeklyAnalyticsPoint(
                week_start=wk_start,
                week_end=wk_end,
                focus_seconds=secs,
                session_count=sess_cnt,
                completed_tasks=task_cnt,
                distraction_count=dist_cnt,
                is_partial=today_local < wk_end,
            )
        )

    return WeeklyAnalyticsResponse(timezone=tz.key, weeks=weeks, items=items)


def get_monthly_analytics(
    db: Session,
    user: User,
    *,
    months: int = 6,
    now_utc: datetime | None = None,
) -> MonthlyAnalyticsResponse:
    """Return continuous monthly calendar breakdown ending with current month."""
    tz = resolve_user_timezone(user.timezone)
    today_local = (now_utc or datetime.now(UTC)).astimezone(tz).date()
    start_year, start_month = _subtract_months(
        today_local.year, today_local.month, months - 1
    )
    window_start = date(start_year, start_month, 1)
    curr_last_day = calendar.monthrange(today_local.year, today_local.month)[1]
    window_end = date(today_local.year, today_local.month, curr_last_day)

    focus_by_day, tasks_by_day, dist_by_day = _load_window_activity(
        db, user.id, window_start, window_end, tz
    )

    items: list[MonthlyAnalyticsPoint] = []
    for offset in range(months):
        yr, mo = _subtract_months(today_local.year, today_local.month, months - 1 - offset)
        days_in_mo = calendar.monthrange(yr, mo)[1]
        mo_end = date(yr, mo, days_in_mo)
        secs = 0
        sess_cnt = 0
        task_cnt = 0
        dist_cnt = 0
        for day_num in range(1, days_in_mo + 1):
            day = date(yr, mo, day_num)
            d_secs, d_cnt = focus_by_day.get(day, (0, 0))
            secs += d_secs
            sess_cnt += d_cnt
            task_cnt += tasks_by_day.get(day, 0)
            dist_cnt += dist_by_day.get(day, 0)

        items.append(
            MonthlyAnalyticsPoint(
                month_key=f"{yr:04d}-{mo:02d}",
                label=date(yr, mo, 1).strftime("%b %Y"),
                focus_seconds=secs,
                session_count=sess_cnt,
                completed_tasks=task_cnt,
                distraction_count=dist_cnt,
                is_partial=today_local < mo_end,
            )
        )

    return MonthlyAnalyticsResponse(timezone=tz.key, months=months, items=items)


def get_distraction_analytics(
    db: Session,
    user: User,
    *,
    days: int = 30,
    now_utc: datetime | None = None,
) -> DistractionAnalyticsResponse:
    """Aggregate distraction frequency, category share, and daily trend in user timezone."""
    tz = resolve_user_timezone(user.timezone)
    today_local = (now_utc or datetime.now(UTC)).astimezone(tz).date()
    start_date = today_local - timedelta(days=days - 1)
    start_utc, end_exclusive_utc = local_date_range_to_utc_bounds(
        start_date, today_local, tz
    )

    rows = db.execute(
        select(Distraction.category, Distraction.logged_at).where(
            Distraction.user_id == user.id,
            Distraction.logged_at >= start_utc,
            Distraction.logged_at < end_exclusive_utc,
        )
    ).all()

    effective_ts = func.coalesce(FocusSession.ended_at, FocusSession.started_at)
    focus_sessions_in_window = int(
        db.scalar(
            select(func.count(FocusSession.id)).where(
                FocusSession.user_id == user.id,
                FocusSession.session_type == FocusSessionType.FOCUS.value,
                FocusSession.status.in_(
                    [
                        FocusSessionStatus.COMPLETED.value,
                        FocusSessionStatus.STOPPED.value,
                    ]
                ),
                effective_ts >= start_utc,
                effective_ts < end_exclusive_utc,
            )
        )
        or 0
    )

    cat_counts: dict[str, int] = defaultdict(int)
    day_counts: dict[date, int] = defaultdict(int)
    for cat, logged_at in rows:
        cat_counts[str(cat)] += 1
        day_counts[logged_at.astimezone(tz).date()] += 1

    total_distractions = len(rows)
    categories = [
        DistractionCategoryStat(
            category=DistractionCategory(cat),
            count=cnt,
            percentage=round((cnt / total_distractions) * 100.0, 1)
            if total_distractions > 0
            else 0.0,
        )
        for cat, cnt in cat_counts.items()
    ]
    categories.sort(key=lambda item: (-item.count, item.category.value))

    daily_trend = [
        DistractionDailyPoint(
            date=start_date + timedelta(days=offset),
            count=day_counts.get(start_date + timedelta(days=offset), 0),
        )
        for offset in range(days)
    ]

    distractions_per_session = (
        round(total_distractions / focus_sessions_in_window, 2)
        if focus_sessions_in_window > 0
        else None
    )

    return DistractionAnalyticsResponse(
        timezone=tz.key,
        days=days,
        total_distractions=total_distractions,
        focus_sessions_in_window=focus_sessions_in_window,
        distractions_per_session=distractions_per_session,
        categories=categories,
        daily_trend=daily_trend,
    )
