"""User profile, preferences, and account deletion REST endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, rate_limit_auth, verify_csrf_and_origin
from app.api.v1.auth import clear_auth_cookies
from app.db.session import get_db
from app.models.session import UserSession
from app.models.user import User
from app.schemas.auth import UserPublic
from app.schemas.user import UserDeleteRequest, UserProfileUpdateRequest
from app.services.user_service import delete_user_account, update_user_profile

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserPublic, status_code=status.HTTP_200_OK)
def get_my_profile(
    current_user: Annotated[User, Depends(get_current_user)],
) -> UserPublic:
    """Return the authenticated user's profile and preferences."""
    return UserPublic.model_validate(current_user)


@router.patch("/me", response_model=UserPublic, status_code=status.HTTP_200_OK)
def update_my_profile(
    payload: UserProfileUpdateRequest,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(verify_csrf_and_origin)
    ],
    db: Annotated[Session, Depends(get_db)],
) -> UserPublic:
    """Update user profile, IANA timezone, focus/break defaults, or verified email."""
    _, user = session_and_user
    updated = update_user_profile(db, user, payload)
    return UserPublic.model_validate(updated)


@router.delete(
    "/me",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limit_auth("delete_account"))],
)
def delete_my_account(
    payload: UserDeleteRequest,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(verify_csrf_and_origin)
    ],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Hard-delete the authenticated user account and all owned data, clearing cookies."""
    _, user = session_and_user
    delete_user_account(db, user, payload.current_password)
    empty_response = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_auth_cookies(empty_response)
    return empty_response
