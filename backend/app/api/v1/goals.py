"""Goal management REST endpoints under /api/v1/goals."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, verify_csrf_and_origin
from app.db.session import get_db
from app.models.goal import GoalPeriodType, GoalStatus
from app.models.session import UserSession
from app.models.user import User
from app.schemas.goal import (
    GoalCreateRequest,
    GoalListResponse,
    GoalPublic,
    GoalUpdateRequest,
)
from app.services.goal_service import (
    create_goal,
    delete_goal,
    get_goal_by_id,
    list_goals,
    update_goal,
)

router = APIRouter(prefix="/goals", tags=["goals"])


@router.post("", response_model=GoalPublic, status_code=status.HTTP_201_CREATED)
def create_goal_endpoint(
    payload: GoalCreateRequest,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(verify_csrf_and_origin)
    ],
    db: Annotated[Session, Depends(get_db)],
) -> GoalPublic:
    """Create a new goal owned by the authenticated user."""
    _, user = session_and_user
    return create_goal(db, user, payload)


@router.get("", response_model=GoalListResponse, status_code=status.HTTP_200_OK)
def list_goals_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    goal_status: Annotated[GoalStatus | None, Query(alias="status")] = None,
    period_type: GoalPeriodType | None = None,
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> GoalListResponse:
    """List paginated goals owned by the authenticated user."""
    return list_goals(
        db,
        current_user,
        goal_status=goal_status,
        period_type=period_type,
        page=page,
        page_size=page_size,
    )


@router.get("/{goal_id}", response_model=GoalPublic, status_code=status.HTTP_200_OK)
def get_goal_endpoint(
    goal_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> GoalPublic:
    """Fetch a single ownership-verified goal with live progress."""
    return get_goal_by_id(db, current_user, goal_id)


@router.patch("/{goal_id}", response_model=GoalPublic, status_code=status.HTTP_200_OK)
def update_goal_endpoint(
    goal_id: UUID,
    payload: GoalUpdateRequest,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(verify_csrf_and_origin)
    ],
    db: Annotated[Session, Depends(get_db)],
) -> GoalPublic:
    """Update a user-owned goal."""
    _, user = session_and_user
    return update_goal(db, user, goal_id, payload)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal_endpoint(
    goal_id: UUID,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(verify_csrf_and_origin)
    ],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Delete a user-owned goal."""
    _, user = session_and_user
    delete_goal(db, user.id, goal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
