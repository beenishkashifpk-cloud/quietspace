"""Business logic for user registration, login, sessions, and password changes."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    generate_csrf_token,
    generate_session_token,
    hash_password,
    hash_session_token,
    password_needs_rehash,
    verify_dummy_password,
    verify_password,
)
from app.models.session import UserSession
from app.models.user import User
from app.schemas.auth import ChangePasswordRequest, LoginRequest, RegisterRequest


@dataclass(frozen=True)
class IssuedSession:
    """Returned to HTTP layer when a new session cookie must be set."""

    session: UserSession
    raw_token: str


def _create_user_session(db: Session, user: User) -> IssuedSession:
    """Create and persist a new hashed server-side session for a user."""
    settings = get_settings()
    now = datetime.now(UTC)
    raw_token = generate_session_token()
    csrf_token = generate_csrf_token()

    session = UserSession(
        user_id=user.id,
        token_hash=hash_session_token(raw_token),
        csrf_token=csrf_token,
        expires_at=now + timedelta(hours=settings.SESSION_TTL_HOURS),
        last_used_at=now,
    )
    db.add(session)
    return IssuedSession(session=session, raw_token=raw_token)


def register_user(db: Session, payload: RegisterRequest) -> tuple[User, IssuedSession]:
    """Register a new user account and issue its initial server-managed session."""
    existing = db.scalar(select(User.id).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=payload.name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        timezone=payload.timezone,
    )
    db.add(user)

    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc

    issued = _create_user_session(db, user)
    db.commit()
    db.refresh(user)
    db.refresh(issued.session)
    return user, issued


def authenticate_user(
    db: Session,
    payload: LoginRequest,
    existing_raw_token: str | None = None,
) -> tuple[User, IssuedSession]:
    """Verify credentials and rotate the session to prevent session fixation."""
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None:
        verify_dummy_password(payload.password)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not verify_password(payload.password, user.password_hash) or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)

    # Rotate any prior session sent by this client to prevent session fixation.
    if existing_raw_token:
        old_hash = hash_session_token(existing_raw_token)
        now = datetime.now(UTC)
        db.execute(
            update(UserSession)
            .where(UserSession.token_hash == old_hash, UserSession.revoked_at.is_(None))
            .values(revoked_at=now)
        )

    issued = _create_user_session(db, user)
    db.commit()
    db.refresh(user)
    db.refresh(issued.session)
    return user, issued


def get_active_session_and_user(
    db: Session, raw_token: str
) -> tuple[UserSession, User] | None:
    """Resolve an unrevoked, unexpired session and active user from a raw token."""
    if not raw_token:
        return None

    now = datetime.now(UTC)
    token_hash = hash_session_token(raw_token)
    row = db.execute(
        select(UserSession, User)
        .join(User, UserSession.user_id == User.id)
        .where(
            UserSession.token_hash == token_hash,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > now,
            User.is_active.is_(True),
        )
    ).first()

    if row is None:
        return None

    session, user = row[0], row[1]
    if (now - session.last_used_at) >= timedelta(seconds=60):
        session.last_used_at = now
        db.commit()
        db.refresh(session)

    return session, user


def revoke_session(db: Session, session: UserSession) -> None:
    """Revoke a session in PostgreSQL so its cookie cannot be reused."""
    if session.revoked_at is None:
        session.revoked_at = datetime.now(UTC)
        db.commit()


def change_user_password(
    db: Session,
    user: User,
    payload: ChangePasswordRequest,
) -> IssuedSession:
    """Verify current password, update hash, revoke prior sessions, and rotate session."""
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )

    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from current password.",
        )

    now = datetime.now(UTC)
    user.password_hash = hash_password(payload.new_password)

    # Revoke all existing sessions for this user across devices.
    db.execute(
        update(UserSession)
        .where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )

    issued = _create_user_session(db, user)
    db.commit()
    db.refresh(user)
    db.refresh(issued.session)
    return issued
