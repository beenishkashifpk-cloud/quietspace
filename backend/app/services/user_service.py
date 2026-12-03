"""Business logic for user profile management and transactional hard deletion."""

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import verify_password
from app.models.distraction import Distraction
from app.models.focus_session import FocusSession
from app.models.goal import Goal
from app.models.session import UserSession
from app.models.task import Task
from app.models.user import User
from app.schemas.user import UserProfileUpdateRequest


def update_user_profile(
    db: Session,
    user: User,
    payload: UserProfileUpdateRequest,
) -> User:
    """Update profile fields, enforcing password confirmation on email changes."""
    if "email" in payload.model_fields_set and payload.email is not None:
        normalized_email = str(payload.email).strip().lower()
        if normalized_email != user.email:
            if not payload.current_password:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Current password is required to change your email address.",
                )
            if not verify_password(payload.current_password, user.password_hash):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Current password is incorrect.",
                )

            existing = db.scalar(
                select(User).where(User.email == normalized_email, User.id != user.id)
            )
            if existing is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email address already exists.",
                )
            user.email = normalized_email

    if "name" in payload.model_fields_set and payload.name is not None:
        user.name = payload.name
    if "timezone" in payload.model_fields_set and payload.timezone is not None:
        user.timezone = payload.timezone
    if (
        "preferred_focus_minutes" in payload.model_fields_set
        and payload.preferred_focus_minutes is not None
    ):
        user.preferred_focus_minutes = payload.preferred_focus_minutes
    if (
        "preferred_break_minutes" in payload.model_fields_set
        and payload.preferred_break_minutes is not None
    ):
        user.preferred_break_minutes = payload.preferred_break_minutes

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        ) from exc

    db.refresh(user)
    return user


def delete_user_account(
    db: Session,
    user: User,
    current_password: str,
) -> None:
    """Verify current password and hard-delete all user data inside one transaction."""
    if not verify_password(current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Current password is incorrect.",
        )

    user_id = user.id
    # Delete strictly in child-to-parent order within a single transaction.
    db.execute(delete(Distraction).where(Distraction.user_id == user_id))
    db.execute(delete(Goal).where(Goal.user_id == user_id))
    db.execute(delete(FocusSession).where(FocusSession.user_id == user_id))
    db.execute(delete(Task).where(Task.user_id == user_id))
    db.execute(delete(UserSession).where(UserSession.user_id == user_id))
    db.execute(delete(User).where(User.id == user_id))
    db.commit()
