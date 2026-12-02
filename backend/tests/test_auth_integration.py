"""PostgreSQL integration and security tests for Slice 1 authentication."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import get_settings
from app.core.rate_limit import auth_rate_limiter
from app.core.security import hash_session_token
from app.db.session import get_session_factory
from app.main import app
from app.models.session import UserSession
from app.models.user import User

ALLOWED_ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def reset_rate_limiter() -> Generator[None]:
    """Ensure rate limiter state never leaks between integration tests."""
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


@pytest.fixture
def created_user_ids() -> Generator[list[uuid.UUID]]:
    """Track only test-created users and delete them cleanly after each test."""
    ids: list[uuid.UUID] = []
    yield ids

    if not ids:
        return

    session_factory = get_session_factory()
    with session_factory() as db:
        users = db.scalars(select(User).where(User.id.in_(ids))).all()
        for user in users:
            db.delete(user)
        db.commit()


def _unique_email() -> str:
    return f"qs_test_{uuid.uuid4().hex[:12]}@example.com"


def _browser_client() -> TestClient:
    """Create a TestClient that sends an allowed browser Origin header by default."""
    return TestClient(app, headers={"Origin": ALLOWED_ORIGIN})


@pytest.mark.integration
def test_register_login_me_and_user_isolation(created_user_ids: list[uuid.UUID]) -> None:
    """Full register -> cookie session -> /me -> duplicate rejection -> isolation flow."""
    settings = get_settings()
    email_a = _unique_email()
    email_b = _unique_email()
    password = "QuietSpaceUser123"

    with _browser_client() as client_a, _browser_client() as client_b:
        reg_resp = client_a.post(
            "/api/v1/auth/register",
            json={"name": "Alice Focus", "email": email_a, "password": password},
        )
        assert reg_resp.status_code == 201
        data = reg_resp.json()
        user_a_id = uuid.UUID(data["user"]["id"])
        created_user_ids.append(user_a_id)

        assert data["user"]["email"] == email_a
        assert "password_hash" not in data["user"]
        assert "password" not in data["user"]
        assert data["csrf_token"]

        raw_cookie = client_a.cookies.get(settings.SESSION_COOKIE_NAME)
        assert raw_cookie is not None
        set_cookie_header = reg_resp.headers.get("set-cookie", "").lower()
        assert "httponly" in set_cookie_header
        assert "samesite=lax" in set_cookie_header

        # Confirm DB stores hashed password & hashed token, never raw values.
        with get_session_factory()() as db:
            db_user = db.get(User, user_a_id)
            assert db_user is not None
            assert db_user.password_hash != password
            assert db_user.password_hash.startswith("$argon2id$")

            db_session = db.scalar(
                select(UserSession).where(UserSession.user_id == user_a_id)
            )
            assert db_session is not None
            assert db_session.token_hash != raw_cookie
            assert db_session.token_hash == hash_session_token(raw_cookie)

        # Duplicate email (including uppercase variant) must be rejected.
        dup_resp = client_a.post(
            "/api/v1/auth/register",
            json={"name": "Dup", "email": email_a.upper(), "password": password},
        )
        assert dup_resp.status_code == 409

        # Register second user and confirm User A and User B stay strictly isolated.
        reg_b = client_b.post(
            "/api/v1/auth/register",
            json={"name": "Bob Focus", "email": email_b, "password": password},
        )
        assert reg_b.status_code == 201
        created_user_ids.append(uuid.UUID(reg_b.json()["user"]["id"]))

        me_a = client_a.get("/api/v1/auth/me")
        me_b = client_b.get("/api/v1/auth/me")
        assert me_a.status_code == 200
        assert me_b.status_code == 200
        assert me_a.json()["user"]["email"] == email_a
        assert me_b.json()["user"]["email"] == email_b
        assert me_a.json()["user"]["id"] != me_b.json()["user"]["id"]


@pytest.mark.integration
def test_login_generic_errors_and_session_rotation(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Wrong password and unknown email share generic error; login rotates session."""
    settings = get_settings()
    email = _unique_email()
    password = "QuietSpaceUser123"

    with _browser_client() as client:
        reg = client.post(
            "/api/v1/auth/register",
            json={"name": "Rotate User", "email": email, "password": password},
        )
        assert reg.status_code == 201
        user_id = uuid.UUID(reg.json()["user"]["id"])
        created_user_ids.append(user_id)

        first_raw_token = client.cookies.get(settings.SESSION_COOKIE_NAME)
        assert first_raw_token is not None

        # Wrong password and non-existent email must return identical generic 401 message.
        bad_pw = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "WrongPassword123"},
        )
        bad_email = client.post(
            "/api/v1/auth/login",
            json={"email": _unique_email(), "password": password},
        )
        assert bad_pw.status_code == 401
        assert bad_email.status_code == 401
        assert bad_pw.json() == bad_email.json() == {"detail": "Invalid email or password."}

        # Valid login while holding old cookie must rotate session & revoke old one.
        login_resp = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        assert login_resp.status_code == 200
        second_raw_token = client.cookies.get(settings.SESSION_COOKIE_NAME)
        assert second_raw_token is not None
        assert second_raw_token != first_raw_token

        with get_session_factory()() as db:
            old_session = db.scalar(
                select(UserSession).where(
                    UserSession.token_hash == hash_session_token(first_raw_token)
                )
            )
            new_session = db.scalar(
                select(UserSession).where(
                    UserSession.token_hash == hash_session_token(second_raw_token)
                )
            )
            assert old_session is not None and old_session.revoked_at is not None
            assert new_session is not None and new_session.revoked_at is None


@pytest.mark.integration
def test_unauthenticated_expired_and_logged_out_sessions_rejected(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Unauthenticated, logged-out, and expired sessions must all return 401."""
    settings = get_settings()
    email = _unique_email()
    password = "QuietSpaceUser123"

    with _browser_client() as unauth_client:
        assert unauth_client.get("/api/v1/auth/me").status_code == 401

    with _browser_client() as client:
        reg = client.post(
            "/api/v1/auth/register",
            json={"name": "Session Lifecycle", "email": email, "password": password},
        )
        assert reg.status_code == 201
        created_user_ids.append(uuid.UUID(reg.json()["user"]["id"]))
        csrf_token = reg.json()["csrf_token"]
        raw_token = client.cookies.get(settings.SESSION_COOKIE_NAME)
        assert raw_token is not None

        # Logout revokes session in PostgreSQL.
        logout_resp = client.post(
            "/api/v1/auth/logout",
            headers={"X-CSRF-Token": csrf_token},
        )
        assert logout_resp.status_code == 200
        assert client.get("/api/v1/auth/me").status_code == 401

        # Replaying the revoked raw cookie must also fail.
        with _browser_client() as replay_client:
            replay_client.cookies.set(settings.SESSION_COOKIE_NAME, raw_token)
            assert replay_client.get("/api/v1/auth/me").status_code == 401

        # Login again, then expire the session in PostgreSQL.
        login_resp = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        assert login_resp.status_code == 200
        new_raw_token = client.cookies.get(settings.SESSION_COOKIE_NAME)
        assert new_raw_token is not None

        with get_session_factory()() as db:
            session_row = db.scalar(
                select(UserSession).where(
                    UserSession.token_hash == hash_session_token(new_raw_token)
                )
            )
            assert session_row is not None
            session_row.expires_at = datetime.now(UTC) - timedelta(minutes=1)
            db.commit()

        assert client.get("/api/v1/auth/me").status_code == 401


@pytest.mark.integration
def test_origin_referer_and_csrf_protection(created_user_ids: list[uuid.UUID]) -> None:
    """Missing Origin+Referer, malicious Origin/Referer, spoofed Host, and bad CSRF return 403."""
    email = _unique_email()
    password = "QuietSpaceUser123"

    with TestClient(app) as raw_client:
        # 1. Missing both Origin and Referer must be rejected (HTTP 403).
        missing_headers = raw_client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        assert missing_headers.status_code == 403

        # 2. Malicious Origin must be rejected (HTTP 403).
        evil_origin = raw_client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
            headers={"Origin": "https://evil.example"},
        )
        assert evil_origin.status_code == 403

        # 3. Malicious Referer must be rejected (HTTP 403).
        evil_referer = raw_client.post(
            "/api/v1/auth/register",
            json={"name": "Eve", "email": email, "password": password},
            headers={"Referer": "https://evil.example/phish"},
        )
        assert evil_referer.status_code == 403

        # 4. Spoofed Host header matching Origin must NOT bypass CORS_ORIGINS.
        spoofed_host = raw_client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
            headers={
                "Host": "attacker.example",
                "Origin": "http://attacker.example",
            },
        )
        assert spoofed_host.status_code == 403

        # 5. Valid Referer (without Origin) from configured CORS_ORIGINS is accepted.
        reg = raw_client.post(
            "/api/v1/auth/register",
            json={"name": "CSRF User", "email": email, "password": password},
            headers={"Referer": f"{ALLOWED_ORIGIN}/register"},
        )
        assert reg.status_code == 201
        created_user_ids.append(uuid.UUID(reg.json()["user"]["id"]))
        csrf_token = reg.json()["csrf_token"]

        # 6. Logout without Origin/Referer or without X-CSRF-Token must return 403.
        assert (
            raw_client.post(
                "/api/v1/auth/logout",
                headers={"X-CSRF-Token": csrf_token},
            ).status_code
            == 403
        )
        assert (
            raw_client.post(
                "/api/v1/auth/logout",
                headers={"Origin": ALLOWED_ORIGIN},
            ).status_code
            == 403
        )
        assert (
            raw_client.post(
                "/api/v1/auth/logout",
                headers={"Origin": ALLOWED_ORIGIN, "X-CSRF-Token": "tampered-token"},
            ).status_code
            == 403
        )

        # 7. Disallowed Origin even with valid CSRF token must return 403.
        assert (
            raw_client.post(
                "/api/v1/auth/logout",
                headers={
                    "X-CSRF-Token": csrf_token,
                    "Origin": "https://evil.example",
                },
            ).status_code
            == 403
        )

        # 8. Valid Origin + valid CSRF token succeeds.
        ok_logout = raw_client.post(
            "/api/v1/auth/logout",
            headers={
                "X-CSRF-Token": csrf_token,
                "Origin": ALLOWED_ORIGIN,
            },
        )
        assert ok_logout.status_code == 200


@pytest.mark.integration
def test_change_password_revokes_other_sessions(created_user_ids: list[uuid.UUID]) -> None:
    """Changing password must revoke other active sessions and rotate current cookie."""
    email = _unique_email()
    old_pw = "OldQuietPass123"
    new_pw = "NewQuietPass456"

    with _browser_client() as client_one, _browser_client() as client_two:
        reg = client_one.post(
            "/api/v1/auth/register",
            json={"name": "Multi Session", "email": email, "password": old_pw},
        )
        assert reg.status_code == 201
        created_user_ids.append(uuid.UUID(reg.json()["user"]["id"]))

        login_two = client_two.post(
            "/api/v1/auth/login",
            json={"email": email, "password": old_pw},
        )
        assert login_two.status_code == 200
        csrf_two = login_two.json()["csrf_token"]

        cp_resp = client_two.post(
            "/api/v1/auth/change-password",
            json={"current_password": old_pw, "new_password": new_pw},
            headers={"X-CSRF-Token": csrf_two},
        )
        assert cp_resp.status_code == 200

        # Session one must be invalidated immediately; session two stays active.
        assert client_one.get("/api/v1/auth/me").status_code == 401
        assert client_two.get("/api/v1/auth/me").status_code == 200

        # Old password must no longer work.
        assert (
            client_one.post(
                "/api/v1/auth/login",
                json={"email": email, "password": old_pw},
            ).status_code
            == 401
        )


@pytest.mark.integration
def test_login_rate_limiting() -> None:
    """Exceeding AUTH_RATE_LIMIT_MAX_ATTEMPTS must trigger HTTP 429."""
    settings = get_settings()
    email = _unique_email()

    with _browser_client() as client:
        for _ in range(settings.AUTH_RATE_LIMIT_MAX_ATTEMPTS):
            resp = client.post(
                "/api/v1/auth/login",
                json={"email": email, "password": "WrongPassword123"},
            )
            assert resp.status_code == 401

        blocked = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "WrongPassword123"},
        )
        assert blocked.status_code == 429
        assert "retry-after" in blocked.headers
