"""Business logic and ownership-scoped PostgreSQL queries for tasks."""

import math
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, case, func, or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.task import Task, TaskPriority, TaskStatus
from app.schemas.task import (
    SortOrder,
    TaskCreateRequest,
    TaskListResponse,
    TaskPublic,
    TaskSortField,
    TaskUpdateRequest,
)


def escape_like_pattern(value: str) -> str:
    """Escape SQL LIKE wildcard characters so user search input is matched literally."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def resolve_completed_at(
    new_status: TaskStatus,
    current_completed_at: datetime | None,
) -> datetime | None:
    """Manage completed_at exclusively on the server based on status transitions."""
    if new_status == TaskStatus.COMPLETED:
        return current_completed_at if current_completed_at is not None else datetime.now(UTC)
    return None


def _build_sort_expression(sort_by: TaskSortField) -> ColumnElement[object]:
    """Map an allowlisted sort key to a SQLAlchemy column or CASE expression."""
    if sort_by == "priority":
        return case(
            (Task.priority == TaskPriority.LOW.value, 1),
            (Task.priority == TaskPriority.MEDIUM.value, 2),
            (Task.priority == TaskPriority.HIGH.value, 3),
            (Task.priority == TaskPriority.URGENT.value, 4),
            else_=0,
        )
    sort_columns: dict[str, ColumnElement[object]] = {
        "created_at": Task.created_at,
        "updated_at": Task.updated_at,
        "due_date": Task.due_date,
        "title": func.lower(Task.title),
    }
    return sort_columns[sort_by]


def create_task(db: Session, user_id: UUID, payload: TaskCreateRequest) -> Task:
    """Create a task owned by the authenticated user."""
    task = Task(
        user_id=user_id,
        title=payload.title,
        description=payload.description,
        priority=payload.priority.value,
        status=payload.status.value,
        due_date=payload.due_date,
        completed_at=resolve_completed_at(payload.status, None),
    )
    db.add(task)
    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create task.",
        ) from exc

    db.refresh(task)
    return task


def get_task_by_id(db: Session, user_id: UUID, task_id: UUID) -> Task:
    """Fetch a single task scoped strictly to the authenticated owner."""
    task = db.scalar(
        select(Task).where(
            Task.id == task_id,
            Task.user_id == user_id,
        )
    )
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    return task


def list_tasks(
    db: Session,
    user_id: UUID,
    *,
    task_status: TaskStatus | None = None,
    priority: TaskPriority | None = None,
    overdue: bool | None = None,
    due_from: datetime | None = None,
    due_to: datetime | None = None,
    search: str | None = None,
    sort_by: TaskSortField = "created_at",
    sort_order: SortOrder = "desc",
    page: int = 1,
    page_size: int = 20,
) -> TaskListResponse:
    """List paginated tasks owned by the authenticated user with filters and stable sort."""
    conditions: list[ColumnElement[bool]] = [Task.user_id == user_id]

    if task_status is not None:
        conditions.append(Task.status == task_status.value)

    if priority is not None:
        conditions.append(Task.priority == priority.value)

    if overdue is True:
        now = datetime.now(UTC)
        conditions.append(Task.due_date.is_not(None))
        conditions.append(Task.due_date < now)
        conditions.append(
            Task.status.in_([TaskStatus.PENDING.value, TaskStatus.IN_PROGRESS.value])
        )
    elif overdue is False:
        now = datetime.now(UTC)
        conditions.append(
            or_(
                Task.due_date.is_(None),
                Task.due_date >= now,
                Task.status.in_([TaskStatus.COMPLETED.value, TaskStatus.CANCELLED.value]),
            )
        )

    if due_from is not None:
        conditions.append(Task.due_date.is_not(None))
        conditions.append(Task.due_date >= due_from)

    if due_to is not None:
        conditions.append(Task.due_date.is_not(None))
        conditions.append(Task.due_date <= due_to)

    if search is not None:
        cleaned_search = search.strip()
        if cleaned_search:
            escaped = escape_like_pattern(cleaned_search)
            pattern = f"%{escaped}%"
            conditions.append(
                or_(
                    Task.title.ilike(pattern, escape="\\"),
                    Task.description.ilike(pattern, escape="\\"),
                )
            )

    total = db.scalar(select(func.count(Task.id)).where(*conditions)) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    sort_expr = _build_sort_expression(sort_by)
    ordered_expr = sort_expr.asc() if sort_order == "asc" else sort_expr.desc()
    if sort_by == "due_date":
        ordered_expr = ordered_expr.nulls_last()

    offset = (page - 1) * page_size
    rows = db.scalars(
        select(Task)
        .where(*conditions)
        .order_by(ordered_expr, Task.id.asc())
        .offset(offset)
        .limit(page_size)
    ).all()

    return TaskListResponse(
        items=[TaskPublic.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def update_task(
    db: Session,
    user_id: UUID,
    task_id: UUID,
    payload: TaskUpdateRequest,
) -> Task:
    """Update owned task fields while enforcing server-managed completed_at rules."""
    task = get_task_by_id(db, user_id, task_id)
    fields = payload.model_fields_set

    if "title" in fields and payload.title is not None:
        task.title = payload.title

    if "description" in fields:
        task.description = payload.description

    if "priority" in fields and payload.priority is not None:
        task.priority = payload.priority.value

    if "due_date" in fields:
        task.due_date = payload.due_date

    if "status" in fields and payload.status is not None:
        task.status = payload.status.value
        task.completed_at = resolve_completed_at(payload.status, task.completed_at)

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update task.",
        ) from exc

    db.refresh(task)
    return task


def delete_task(db: Session, user_id: UUID, task_id: UUID) -> None:
    """Delete an owned task."""
    task = get_task_by_id(db, user_id, task_id)
    db.delete(task)
    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete task.",
        ) from exc
