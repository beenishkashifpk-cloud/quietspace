"""Distraction logging and query REST endpoints."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, verify_csrf_and_origin
from app.db.session import get_db
from app.models.distraction import DistractionCategory
from app.models.session import UserSession
from app.models.user import User
from app.schemas.distraction import (
    DistractionCreateRequest,
    DistractionListResponse,
    DistractionPublic,
)
from app.services.distraction_service import (
    create_distraction,
    delete_distraction,
    list_distractions,
)

router = APIRouter(tags=["distractions"])


def _normalize_query_datetime(
    value: datetime | None, field_name: str
) -> datetime | None:
    """Require timezone-aware datetime query parameters and normalize to UTC."""
    if value is None:
        return None
    if value.tzinfo is None or value.utcoffset() is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} must include a timezone offset (e.g. 'Z' or '+00:00').",
        )
    return value.astimezone(UTC)


@router.post(
    "/focus/{session_id}/distractions",
    response_model=DistractionPublic,
    status_code=status.HTTP_201_CREATED,
)
def log_focus_distraction_endpoint(
    session_id: UUID,
    payload: DistractionCreateRequest,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(verify_csrf_and_origin)
    ],
    db: Annotated[Session, Depends(get_db)],
) -> DistractionPublic:
    """Log a distraction inside one of the authenticated user's focus sessions."""
    _, user = session_and_user
    return create_distraction(db, user.id, session_id, payload)


@router.get(
    "/distractions",
    response_model=DistractionListResponse,
    status_code=status.HTTP_200_OK,
)
def list_distractions_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    category: DistractionCategory | None = None,
    focus_session_id: UUID | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    page: Annotated[int, Query(ge=1, le=10000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> DistractionListResponse:
    """List paginated distractions belonging to the authenticated user."""
    normalized_from = _normalize_query_datetime(date_from, "date_from")
    normalized_to = _normalize_query_datetime(date_to, "date_to")
    return list_distractions(
        db,
        current_user.id,
        category=category,
        focus_session_id=focus_session_id,
        date_from=normalized_from,
        date_to=normalized_to,
        page=page,
        page_size=page_size,
    )


@router.delete(
    "/distractions/{distraction_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_distraction_endpoint(
    distraction_id: UUID,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(verify_csrf_and_origin)
    ],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Delete an ownership-verified distraction log entry."""
    _, user = session_and_user
    delete_distraction(db, user.id, distraction_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
