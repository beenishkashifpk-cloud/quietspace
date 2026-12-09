
"""FastAPI dependencies for authentication, CSRF/Origin checks, and rate limiting."""

from collections.abc import Callable
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import RateLimitServiceUnavailableError, auth_rate_limiter
from app.core.security import constant_time_equals
from app.db.session import get_db
from app.models.session import UserSession
from app.models.user import User
from app.services.auth_service import get_active_session_and_user


def verify_origin(request: Request) -> None:
    """Validate Origin/Referer against explicitly configured allowed origins."""
    settings = get_settings()
    allowed_origins = {
        allowed.strip().rstrip("/").lower() for allowed in settings.cors_origins_list
    }

    origin = request.headers.get("origin")
    if origin is not None:
        normalized_origin = origin.strip().rstrip("/").lower()
        if not normalized_origin or normalized_origin not in allowed_origins:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Request origin is not allowed.",
            )
        return

    referer = request.headers.get("referer")
    if referer is not None:
        parsed = urlsplit(referer.strip())

        if (
            parsed.scheme.lower() not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Request referer is invalid.",
            )

        referer_origin = f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"
        if referer_origin not in allowed_origins:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Request referer is not allowed.",
            )
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Origin or Referer header is required.",
    )


def _resolve_client_ip(request: Request) -> str:
    """Resolve the caller IP from Vercel/proxy headers or socket client."""
    for header_name in ("x-vercel-forwarded-for", "x-forwarded-for"):
        header_value = request.headers.get(header_name)
        if header_value:
            first_ip = header_value.split(",")[0].strip()
            if first_ip:
                return first_ip
    return request.client.host if request.client else "unknown"


def enforce_rate_limit(
    scope: str,
    identifier: str,
    max_attempts: int,
    window_seconds: int,
) -> None:
    """Enforce PostgreSQL rate limit and fail closed with 503 if storage is unavailable."""
    try:
        allowed, retry_after = auth_rate_limiter.check(
            scope=scope,
            identifier=identifier,
            max_attempts=max_attempts,
            window_seconds=window_seconds,
        )
    except RateLimitServiceUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Authentication rate limiting is temporarily unavailable. "
                "Please try again shortly."
            ),
        ) from exc

    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many authentication attempts. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )


def rate_limit_auth(action: str) -> Callable[[Request], None]:
    """Create a per-IP PostgreSQL-backed rate-limiter dependency for auth routes."""

    def _check_rate_limit(request: Request) -> None:
        settings = get_settings()
        enforce_rate_limit(
            scope=action,
            identifier=_resolve_client_ip(request),
            max_attempts=settings.AUTH_RATE_LIMIT_MAX_ATTEMPTS,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
        )

    return _check_rate_limit


def enforce_login_account_rate_limit(normalized_email: str) -> None:
    """Apply an account-level rate limit across distributed IPs on login."""
    settings = get_settings()
    enforce_rate_limit(
        scope="login_account",
        identifier=normalized_email.strip().lower(),
        max_attempts=settings.AUTH_RATE_LIMIT_ACCOUNT_MAX_ATTEMPTS,
        window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
    )


def get_current_session_and_user(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> tuple[UserSession, User]:
    """Authenticate the caller from the HttpOnly session cookie."""
    settings = get_settings()
    raw_token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    resolved = get_active_session_and_user(db, raw_token)
    if resolved is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session is invalid or has expired.",
        )

    return resolved


def get_current_user(
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(get_current_session_and_user)
    ],
) -> User:
    """Return the authenticated User model."""
    return session_and_user[1]


def verify_csrf_and_origin(
    request: Request,
    session_and_user: Annotated[
        tuple[UserSession, User], Depends(get_current_session_and_user)
    ],
) -> tuple[UserSession, User]:
    """Enforce Origin validation and session-bound X-CSRF-Token verification."""
    verify_origin(request)
    session, _ = session_and_user
    provided_csrf = request.headers.get("x-csrf-token")
    if not provided_csrf or not constant_time_equals(session.csrf_token, provided_csrf):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF validation failed.",
        )
    return session_and_user
