"""Business logic and timezone-aware progress evaluation for Slice 5 goals."""

import calendar
import math
from datetime import UTC, date, datetime, time, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.focus_session import FocusSession, FocusSessionStatus, FocusSessionType
from app.models.goal import Goal, GoalMetricType, GoalPeriodType, GoalStatus
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.goal import (
    GoalCreateRequest,
    GoalListResponse,
    GoalPublic,
    GoalUpdateRequest,
)


def resolve_user_timezone(timezone_name: str | None) -> ZoneInfo:
    """Resolve user IANA timezone defensively, falling back to UTC if invalid."""
    if not timezone_name:
        return ZoneInfo("UTC")
    try:
        return ZoneInfo(timezone_name)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


def default_period_dates(
    period_type: GoalPeriodType,
    today_local: date,
) -> tuple[date, date]:
    """Compute inclusive local calendar bounds for daily, weekly, or monthly goals."""
    if period_type == GoalPeriodType.DAILY:
        return today_local, today_local
    if period_type == GoalPeriodType.WEEKLY:
        week_start = today_local - timedelta(days=today_local.weekday())
        week_end = week_start + timedelta(days=6)
        return week_start, week_end
    last_day = calendar.monthrange(today_local.year, today_local.month)[1]
    return date(today_local.year, today_local.month, 1), date(
        today_local.year, today_local.month, last_day
    )


def local_date_range_to_utc_bounds(
    start_date: date,
    end_date: date,
    tz: ZoneInfo,
) -> tuple[datetime, datetime]:
    """Convert inclusive local calendar dates to [start_utc, end_exclusive_utc)."""
    start_local = datetime.combine(start_date, time.min, tzinfo=tz)
    end_exclusive_local = datetime.combine(
        end_date + timedelta(days=1), time.min, tzinfo=tz
    )
    return start_local.astimezone(UTC), end_exclusive_local.astimezone(UTC)


def compute_progress_percentage(current_value: int, target_value: int) -> float:
    """Compute goal percentage clamped to [0.0, 100.0] without division-by-zero."""
    if target_value <= 0:
        return 0.0
    raw = (max(0, current_value) / target_value) * 100.0
    return min(100.0, round(raw, 1))


def compute_activity_value(
    db: Session,
    user_id: UUID,
    metric_type: GoalMetricType,
    start_date: date,
    end_date: date,
    tz: ZoneInfo,
) -> int:
    """Compute real focus minutes or completed task count inside the goal date window."""
    start_utc, end_exclusive_utc = local_date_range_to_utc_bounds(
        start_date, end_date, tz
    )

    if metric_type == GoalMetricType.FOCUS_MINUTES:
        effective_ts = func.coalesce(FocusSession.ended_at, FocusSession.started_at)
        total_seconds = db.scalar(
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
        return int(total_seconds or 0) // 60

    if metric_type == GoalMetricType.TASKS_COMPLETED:
        completed_count = db.scalar(
            select(func.count(Task.id)).where(
                Task.user_id == user_id,
                Task.status == TaskStatus.COMPLETED.value,
                Task.completed_at.is_not(None),
                Task.completed_at >= start_utc,
                Task.completed_at < end_exclusive_utc,
            )
        )
        return int(completed_count or 0)

    return 0


def build_goal_public(
    db: Session,
    goal: Goal,
    tz: ZoneInfo,
    *,
    now_utc: datetime | None = None,
) -> GoalPublic:
    """Serialize a Goal with dynamic activity progress and archived freeze rules."""
    reference_now = (now_utc or datetime.now(UTC)).astimezone(tz)
    today_local = reference_now.date()

    metric_enum = GoalMetricType(goal.metric_type)
    status_enum = GoalStatus(goal.status)
    period_enum = GoalPeriodType(goal.period_type)

    # Archived goals retain their frozen snapshot; manual goals use stored current_value.
    if status_enum == GoalStatus.ARCHIVED or metric_enum == GoalMetricType.MANUAL:
        current_value = max(0, goal.current_value)
    else:
        current_value = compute_activity_value(
            db,
            goal.user_id,
            metric_enum,
            goal.start_date,
            goal.end_date,
            tz,
        )

    is_expired = status_enum == GoalStatus.ACTIVE and today_local > goal.end_date
    percentage = compute_progress_percentage(current_value, goal.target_value)

    return GoalPublic(
        id=goal.id,
        title=goal.title,
        description=goal.description,
        period_type=period_enum,
        metric_type=metric_enum,
        target_value=goal.target_value,
        current_value=current_value,
        progress_percentage=percentage,
        is_expired=is_expired,
        start_date=goal.start_date,
        end_date=goal.end_date,
        status=status_enum,
        created_at=goal.created_at,
        updated_at=goal.updated_at,
    )


def create_goal(
    db: Session,
    user: User,
    payload: GoalCreateRequest,
) -> GoalPublic:
    """Create an ownership-scoped goal with timezone-aware default date bounds."""
    tz = resolve_user_timezone(user.timezone)
    today_local = datetime.now(UTC).astimezone(tz).date()
    default_start, default_end = default_period_dates(payload.period_type, today_local)

    start_date = payload.start_date if payload.start_date is not None else default_start
    end_date = payload.end_date if payload.end_date is not None else default_end
    if end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="end_date cannot be earlier than start_date.",
        )

    stored_current = (
        payload.current_value
        if payload.metric_type == GoalMetricType.MANUAL and payload.current_value is not None
        else 0
    )

    goal = Goal(
        user_id=user.id,
        title=payload.title,
        description=payload.description,
        period_type=payload.period_type.value,
        metric_type=payload.metric_type.value,
        target_value=payload.target_value,
        current_value=stored_current,
        start_date=start_date,
        end_date=end_date,
        status=GoalStatus.ACTIVE.value,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return build_goal_public(db, goal, tz)


def list_goals(
    db: Session,
    user: User,
    *,
    goal_status: GoalStatus | None = None,
    period_type: GoalPeriodType | None = None,
    page: int = 1,
    page_size: int = 20,
) -> GoalListResponse:
    """List paginated goals owned by the user with computed progress."""
    tz = resolve_user_timezone(user.timezone)
    conditions = [Goal.user_id == user.id]
    if goal_status is not None:
        conditions.append(Goal.status == goal_status.value)
    if period_type is not None:
        conditions.append(Goal.period_type == period_type.value)

    total = int(db.scalar(select(func.count(Goal.id)).where(*conditions)) or 0)
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    offset = (page - 1) * page_size

    rows = db.scalars(
        select(Goal)
        .where(*conditions)
        .order_by(Goal.created_at.desc(), Goal.id.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    now_utc = datetime.now(UTC)
    items = [build_goal_public(db, row, tz, now_utc=now_utc) for row in rows]

    return GoalListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_goal_by_id(db: Session, user: User, goal_id: UUID) -> GoalPublic:
    """Retrieve a single ownership-verified goal with live progress."""
    goal = db.scalar(
        select(Goal).where(Goal.id == goal_id, Goal.user_id == user.id)
    )
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found.",
        )
    return build_goal_public(db, goal, resolve_user_timezone(user.timezone))


def update_goal(
    db: Session,
    user: User,
    goal_id: UUID,
    payload: GoalUpdateRequest,
) -> GoalPublic:
    """Update a user-owned goal while enforcing manual-only current_value & archive freeze."""
    goal = db.scalar(
        select(Goal).where(Goal.id == goal_id, Goal.user_id == user.id)
    )
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found.",
        )

    tz = resolve_user_timezone(user.timezone)
    metric_enum = GoalMetricType(goal.metric_type)

    if "current_value" in payload.model_fields_set and metric_enum != GoalMetricType.MANUAL:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="current_value can only be manually updated for 'manual' goals.",
        )

    if "title" in payload.model_fields_set and payload.title is not None:
        goal.title = payload.title
    if "description" in payload.model_fields_set:
        goal.description = payload.description
    if "target_value" in payload.model_fields_set and payload.target_value is not None:
        goal.target_value = payload.target_value
    if (
        "current_value" in payload.model_fields_set
        and payload.current_value is not None
        and metric_enum == GoalMetricType.MANUAL
    ):
        goal.current_value = payload.current_value

    next_start = (
        payload.start_date
        if "start_date" in payload.model_fields_set and payload.start_date is not None
        else goal.start_date
    )
    next_end = (
        payload.end_date
        if "end_date" in payload.model_fields_set and payload.end_date is not None
        else goal.end_date
    )
    if next_end < next_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="end_date cannot be earlier than start_date.",
        )
    goal.start_date = next_start
    goal.end_date = next_end

    if "status" in payload.model_fields_set and payload.status is not None:
        prev_status = GoalStatus(goal.status)
        next_status = payload.status
        if (
            next_status == GoalStatus.ARCHIVED
            and prev_status != GoalStatus.ARCHIVED
            and metric_enum != GoalMetricType.MANUAL
        ):
            # Freeze activity-backed progress at archive time so future work does not alter history.
            goal.current_value = compute_activity_value(
                db,
                goal.user_id,
                metric_enum,
                goal.start_date,
                goal.end_date,
                tz,
            )
        goal.status = next_status.value

    db.commit()
    db.refresh(goal)
    return build_goal_public(db, goal, tz)


def delete_goal(db: Session, user_id: UUID, goal_id: UUID) -> None:
    """Delete an ownership-verified goal."""
    goal = db.scalar(
        select(Goal).where(Goal.id == goal_id, Goal.user_id == user_id)
    )
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found.",
        )
    db.delete(goal)
    db.commit()
