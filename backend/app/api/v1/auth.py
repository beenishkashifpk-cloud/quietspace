"""Authentication endpoints: register, login, logout, current user, change password."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import (
    enforce_login_account_rate_limit,
    get_current_session_and_user,
    rate_limit_auth,
    verify_csrf_and_origin,
    verify_origin,
)
from app.core.config import get_settings
from app.db.session import get_db
from app.models.session import UserSession
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    UserPublic,
)
from app.services.auth_service import (
    IssuedSession,
    authenticate_user,
    change_user_password,
    register_user,
    revoke_session,
)

router = APIRouter(prefix="/auth", tags=["authentication"])


def _set_auth_cookies(response: Response, issued: IssuedSession) -> None:
    """Attach HttpOnly session cookie and readable CSRF cookie."""
    settings = get_settings()
    max_age = settings.SESSION_TTL_HOURS * 3600
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=issued.raw_token,
        httponly=True,
        secure=settings.use_secure_cookies,
        samesite="lax",
        max_age=max_age,
        path="/",
    )
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=issued.session.csrf_token,
        httponly=False,
        secure=settings.use_secure_cookies,
        samesite="lax",
        max_age=max_age,
        path="/",
    )


def clear_auth_cookies(response: Response) -> None:
    """Expire both session and CSRF cookies on the client."""
    settings = get_settings()
    for cookie_name in (settings.SESSION_COOKIE_NAME, settings.CSRF_COOKIE_NAME):
        response.delete_cookie(
            key=cookie_name,
            path="/",
            samesite="lax",
            secure=settings.use_secure_cookies,
        )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_origin), Depends(rate_limit_auth("register"))],
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> AuthResponse:
    """Register a new user account and establish an authenticated session."""
    user, issued = register_user(db, payload)
    _set_auth_cookies(response, issued)
    return AuthResponse(
        user=UserPublic.model_validate(user),
        csrf_token=issued.session.csrf_token,
    )


@router.post(
    "/login",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(verify_origin), Depends(rate_limit_auth("login"))],
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> AuthResponse:
    """Authenticate a user and rotate the session token to prevent fixation."""
    enforce_login_account_rate_limit(payload.email)
    settings = get_settings()
    existing_raw_token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    user, issued = authenticate_user(db, payload, existing_raw_token=existing_raw_token)
    _set_auth_cookies(response, issued)
    return AuthResponse(
        user=UserPublic.model_validate(user),
        csrf_token=issued.session.csrf_token,
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
)
def logout(
    response: Response,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    """Revoke the active server-side session and clear auth cookies."""
    session, _ = session_and_user
    revoke_session(db, session)
    clear_auth_cookies(response)
    return MessageResponse(message="Logged out successfully.")


@router.get("/me", response_model=AuthResponse, status_code=status.HTTP_200_OK)
def get_me(
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(get_current_session_and_user)
    ],
) -> AuthResponse:
    """Return the currently authenticated user profile and active CSRF token."""
    session, user = session_and_user
    return AuthResponse(
        user=UserPublic.model_validate(user),
        csrf_token=session.csrf_token,
    )


@router.post(
    "/change-password",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(rate_limit_auth("change_password"))],
)
def change_password(
    payload: ChangePasswordRequest,
    response: Response,
    session_and_user: Annotated[tuple[UserSession, User], Depends(verify_csrf_and_origin)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthResponse:
    """Change password, revoke all old sessions, and issue a rotated session."""
    _, user = session_and_user
    issued = change_user_password(db, user, payload)
    _set_auth_cookies(response, issued)
    return AuthResponse(
        user=UserPublic.model_validate(user),
        csrf_token=issued.session.csrf_token,
    )
