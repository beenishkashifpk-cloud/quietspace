"""Focus session timer and history REST endpoints under /api/v1/focus."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, verify_csrf_and_origin
from app.db.session import get_db
from app.models.focus_session import FocusSessionStatus, FocusSessionType
from app.models.session import UserSession
from app.models.user import User
from app.schemas.focus import (
    FocusSessionListResponse,
    FocusSessionPublic,
    FocusSessionStartRequest,
)
from app.services.focus_service import (
    complete_focus_session,
    delete_focus_session,
    get_active_focus_session,
    get_focus_session_by_id,
    list_focus_sessions,
    pause_focus_session,
    resume_focus_session,
    start_focus_session,
    stop_focus_session,
)

router = APIRouter(prefix="/focus", tags=["focus"])


@router.post("/start", response_model=FocusSessionPublic, status_code=status.HTTP_201_CREATED)
def start_focus_session_endpoint(
    payload: FocusSessionStartRequest,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> FocusSessionPublic:
    """Start a new focus or break session for the authenticated user."""
    _, user = session_and_user
    return start_focus_session(db, user, payload)


@router.get("/active", response_model=FocusSessionPublic | None, status_code=status.HTTP_200_OK)
def get_active_focus_session_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> FocusSessionPublic | None:
    """Retrieve the authenticated user's active or paused session for refresh recovery."""
    return get_active_focus_session(db, current_user.id)


@router.get("/sessions", response_model=FocusSessionListResponse, status_code=status.HTTP_200_OK)
def list_focus_sessions_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    session_status: Annotated[FocusSessionStatus | None, Query(alias="status")] = None,
    session_type: FocusSessionType | None = None,
    task_id: UUID | None = None,
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> FocusSessionListResponse:
    """List paginated focus session history belonging to the authenticated user."""
    return list_focus_sessions(
        db,
        current_user.id,
        session_status=session_status,
        session_type=session_type,
        task_id=task_id,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/sessions/{session_id}",
    response_model=FocusSessionPublic,
    status_code=status.HTTP_200_OK,
)
def get_focus_session_endpoint(
    session_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> FocusSessionPublic:
    """Retrieve a single focus session owned by the authenticated user."""
    return get_focus_session_by_id(db, current_user.id, session_id)


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_focus_session_endpoint(
    session_id: UUID,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Delete a focus session owned by the authenticated user."""
    _, user = session_and_user
    delete_focus_session(db, user.id, session_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{session_id}/pause",
    response_model=FocusSessionPublic,
    status_code=status.HTTP_200_OK,
)
def pause_focus_session_endpoint(
    session_id: UUID,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> FocusSessionPublic:
    """Pause an active focus session."""
    _, user = session_and_user
    return pause_focus_session(db, user.id, session_id)


@router.post(
    "/{session_id}/resume",
    response_model=FocusSessionPublic,
    status_code=status.HTTP_200_OK,
)
def resume_focus_session_endpoint(
    session_id: UUID,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> FocusSessionPublic:
    """Resume a paused focus session."""
    _, user = session_and_user
    return resume_focus_session(db, user.id, session_id)


@router.post(
    "/{session_id}/stop",
    response_model=FocusSessionPublic,
    status_code=status.HTTP_200_OK,
)
def stop_focus_session_endpoint(
    session_id: UUID,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> FocusSessionPublic:
    """Stop an active or paused focus session and record capped actual duration."""
    _, user = session_and_user
    return stop_focus_session(db, user.id, session_id)


@router.post(
    "/{session_id}/complete",
    response_model=FocusSessionPublic,
    status_code=status.HTTP_200_OK,
)
def complete_focus_session_endpoint(
    session_id: UUID,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> FocusSessionPublic:
    """Complete a focus session idempotently."""
    _, user = session_and_user
    return complete_focus_session(db, user.id, session_id)
