"""Task management REST endpoints under /api/v1/tasks."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, verify_csrf_and_origin
from app.db.session import get_db
from app.models.session import UserSession
from app.models.task import TaskPriority, TaskStatus
from app.models.user import User
from app.schemas.task import (
    SortOrder,
    TaskCreateRequest,
    TaskListResponse,
    TaskPublic,
    TaskSortField,
    TaskUpdateRequest,
)
from app.services.task_service import (
    create_task,
    delete_task,
    get_task_by_id,
    list_tasks,
    update_task,
)

router = APIRouter(prefix="/tasks", tags=["tasks"])


def _normalize_query_datetime(value: datetime | None, field_name: str) -> datetime | None:
    """Require timezone-aware datetime query parameters and normalize to UTC."""
    if value is None:
        return None
    if value.tzinfo is None or value.utcoffset() is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} must include a timezone offset (e.g. 'Z' or '+00:00').",
        )
    return value.astimezone(UTC)


@router.post("", response_model=TaskPublic, status_code=status.HTTP_201_CREATED)
def create_task_endpoint(
    payload: TaskCreateRequest,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> TaskPublic:
    """Create a new task owned by the authenticated user."""
    _, user = session_and_user
    task = create_task(db, user.id, payload)
    return TaskPublic.model_validate(task)


@router.get("", response_model=TaskListResponse, status_code=status.HTTP_200_OK)
def list_tasks_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    task_status: Annotated[TaskStatus | None, Query(alias="status")] = None,
    priority: TaskPriority | None = None,
    overdue: bool | None = None,
    due_from: datetime | None = None,
    due_to: datetime | None = None,
    search: Annotated[str | None, Query(max_length=100)] = None,
    sort_by: TaskSortField = "created_at",
    sort_order: SortOrder = "desc",
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> TaskListResponse:
    """List tasks belonging exclusively to the authenticated user."""
    normalized_due_from = _normalize_query_datetime(due_from, "due_from")
    normalized_due_to = _normalize_query_datetime(due_to, "due_to")

    if (
        normalized_due_from is not None
        and normalized_due_to is not None
        and normalized_due_from > normalized_due_to
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="due_from must be earlier than or equal to due_to.",
        )

    return list_tasks(
        db,
        current_user.id,
        task_status=task_status,
        priority=priority,
        overdue=overdue,
        due_from=normalized_due_from,
        due_to=normalized_due_to,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.get("/{task_id}", response_model=TaskPublic, status_code=status.HTTP_200_OK)
def get_task_endpoint(
    task_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> TaskPublic:
    """Retrieve a single task owned by the authenticated user."""
    task = get_task_by_id(db, current_user.id, task_id)
    return TaskPublic.model_validate(task)


@router.patch("/{task_id}", response_model=TaskPublic, status_code=status.HTTP_200_OK)
def update_task_endpoint(
    task_id: UUID,
    payload: TaskUpdateRequest,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> TaskPublic:
    """Partially update a task owned by the authenticated user."""
    _, user = session_and_user
    task = update_task(db, user.id, task_id, payload)
    return TaskPublic.model_validate(task)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task_endpoint(
    task_id: UUID,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Delete a task owned by the authenticated user."""
    _, user = session_and_user
    delete_task(db, user.id, task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
