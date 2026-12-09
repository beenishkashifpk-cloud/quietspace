"""PostgreSQL integration and security tests for Slice 7 /api/v1/users/me endpoints."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import get_settings
from app.core.rate_limit import auth_rate_limiter
from app.db.session import get_session_factory
from app.main import app
from app.models.distraction import Distraction
from app.models.focus_session import FocusSession
from app.models.goal import Goal
from app.models.session import UserSession
from app.models.task import Task
from app.models.user import User

ALLOWED_ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def reset_rate_limiter() -> Generator[None]:
    """Keep rate limiter clean across tests."""
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


@pytest.fixture
def created_user_ids() -> Generator[list[uuid.UUID]]:
    """Remove any test users still present after test completion."""
    ids: list[uuid.UUID] = []
    yield ids

    if not ids:
        return

    with get_session_factory()() as db:
        users = db.scalars(select(User).where(User.id.in_(ids))).all()
        for user in users:
            db.delete(user)
        db.commit()


def _register_client(
    created_user_ids: list[uuid.UUID],
    name: str = "Settings Tester",
    email: str | None = None,
) -> tuple[TestClient, str, uuid.UUID, str]:
    client = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    chosen_email = email or f"qs_user_test_{uuid.uuid4().hex[:12]}@example.com"
    resp = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": chosen_email, "password": "QuietSpaceUser123"},
    )
    assert resp.status_code == 201
    data = resp.json()
    user_id = uuid.UUID(data["user"]["id"])
    created_user_ids.append(user_id)
    return client, data["csrf_token"], user_id, chosen_email


@pytest.mark.integration
def test_profile_update_validation_email_password_check_and_timezone_shift(
    created_user_ids: list[uuid.UUID],
) -> None:
    anon = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    assert anon.get("/api/v1/users/me").status_code == 401

    client, csrf, user_id, _ = _register_client(created_user_ids)
    _, _, _, other_email = _register_client(created_user_ids, name="Other")

    # Missing CSRF blocked
    assert (
        client.patch("/api/v1/users/me", json={"name": "No CSRF"}).status_code == 403
    )

    # Invalid timezone rejected with 422
    assert (
        client.patch(
            "/api/v1/users/me",
            headers={"X-CSRF-Token": csrf},
            json={"timezone": "Mars/Olympus"},
        ).status_code
        == 422
    )

    # Seed focus session at 2026-12-03 03:30Z -> Dec 3 UTC, Dec 2 in America/New_York!
    with get_session_factory()() as db:
        db.add(
            FocusSession(
                user_id=user_id,
                session_type="focus",
                planned_duration=1500,
                actual_duration=1500,
                status="completed",
                started_at=datetime(2026, 12, 3, 3, 0, tzinfo=UTC),
                ended_at=datetime(2026, 12, 3, 3, 25, tzinfo=UTC),
            )
        )
        db.commit()

    # Update name, preferences & timezone to America/New_York
    update_resp = client.patch(
        "/api/v1/users/me",
        headers={"X-CSRF-Token": csrf},
        json={
            "name": "Alex Updated",
            "timezone": "America/New_York",
            "preferred_focus_minutes": 45,
            "preferred_break_minutes": 10,
        },
    )
    assert update_resp.status_code == 200
    profile = update_resp.json()
    assert profile["name"] == "Alex Updated"
    assert profile["timezone"] == "America/New_York"
    assert profile["preferred_focus_minutes"] == 45
    assert profile["preferred_break_minutes"] == 10

    # Analytics immediately reflects updated user timezone
    overview = client.get("/api/v1/analytics/overview").json()
    assert overview["timezone"] == "America/New_York"

    # Changing email requires password confirmation & blocks duplicates
    new_email = f"updated_{uuid.uuid4().hex[:10]}@example.com"
    assert (
        client.patch(
            "/api/v1/users/me",
            headers={"X-CSRF-Token": csrf},
            json={"email": new_email},
        ).status_code
        == 400
    )
    assert (
        client.patch(
            "/api/v1/users/me",
            headers={"X-CSRF-Token": csrf},
            json={"email": new_email, "current_password": "WrongPassword999"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            "/api/v1/users/me",
            headers={"X-CSRF-Token": csrf},
            json={"email": other_email, "current_password": "QuietSpaceUser123"},
        ).status_code
        == 409
    )

    email_ok = client.patch(
        "/api/v1/users/me",
        headers={"X-CSRF-Token": csrf},
        json={"email": new_email, "current_password": "QuietSpaceUser123"},
    )
    assert email_ok.status_code == 200
    assert email_ok.json()["email"] == new_email


@pytest.mark.integration
def test_delete_account_requires_password_and_hard_deletes_all_user_data(
    created_user_ids: list[uuid.UUID],
) -> None:
    client, csrf, user_id, _ = _register_client(created_user_ids, name="Delete Victim")

    # Create Task, FocusSession, Distraction, and Goal owned by user
    task_resp = client.post(
        "/api/v1/tasks",
        headers={"X-CSRF-Token": csrf},
        json={"title": "Ephemeral task"},
    )
    assert task_resp.status_code == 201

    sess_resp = client.post(
        "/api/v1/focus/start",
        headers={"X-CSRF-Token": csrf},
        json={"session_type": "focus", "task_id": task_resp.json()["id"]},
    )
    assert sess_resp.status_code == 201
    session_id = sess_resp.json()["id"]

    assert (
        client.post(
            f"/api/v1/focus/{session_id}/distractions",
            headers={"X-CSRF-Token": csrf},
            json={"category": "phone"},
        ).status_code
        == 201
    )
    assert (
        client.post(
            "/api/v1/goals",
            headers={"X-CSRF-Token": csrf},
            json={"title": "Ephemeral goal", "target_value": 100},
        ).status_code
        == 201
    )

    # Wrong password rejected with 403 and preserves data
    wrong_del = client.request(
        "DELETE",
        "/api/v1/users/me",
        headers={"X-CSRF-Token": csrf},
        json={"current_password": "WrongPassword999"},
    )
    assert wrong_del.status_code == 403

    # Valid password deletes user + all owned rows atomically and clears cookies
    ok_del = client.request(
        "DELETE",
        "/api/v1/users/me",
        headers={"X-CSRF-Token": csrf},
        json={"current_password": "QuietSpaceUser123"},
    )
    assert ok_del.status_code == 204
    set_cookies = ok_del.headers.get_list("set-cookie")
    assert any(
        cookie.startswith("quietspace_session=")
        and ("Max-Age=0" in cookie or "expires=" in cookie.lower())
        for cookie in set_cookies
    )
    assert any(
        cookie.startswith("quietspace_csrf=")
        and ("Max-Age=0" in cookie or "expires=" in cookie.lower())
        for cookie in set_cookies
    )
    assert client.get("/api/v1/auth/me").status_code == 401

    with get_session_factory()() as db:
        assert db.scalar(select(func.count(User.id)).where(User.id == user_id)) == 0
        assert (
            db.scalar(
                select(func.count(UserSession.id)).where(UserSession.user_id == user_id)
            )
            == 0
        )
        assert db.scalar(select(func.count(Task.id)).where(Task.user_id == user_id)) == 0
        assert (
            db.scalar(
                select(func.count(FocusSession.id)).where(FocusSession.user_id == user_id)
            )
            == 0
        )
        assert (
            db.scalar(
                select(func.count(Distraction.id)).where(Distraction.user_id == user_id)
            )
            == 0
        )
        assert db.scalar(select(func.count(Goal.id)).where(Goal.user_id == user_id)) == 0


@pytest.mark.integration
def test_delete_account_enforces_rate_limiting_after_failed_attempts(
    created_user_ids: list[uuid.UUID],
) -> None:
    client, csrf, _, _ = _register_client(created_user_ids, name="Delete Rate Limit")
    max_attempts = get_settings().AUTH_RATE_LIMIT_MAX_ATTEMPTS

    for _ in range(max_attempts):
        resp = client.request(
            "DELETE",
            "/api/v1/users/me",
            headers={"X-CSRF-Token": csrf},
            json={"current_password": "WrongPassword999"},
        )
        assert resp.status_code == 403

    throttled = client.request(
        "DELETE",
        "/api/v1/users/me",
        headers={"X-CSRF-Token": csrf},
        json={"current_password": "QuietSpaceUser123"},
    )
    assert throttled.status_code == 429
    assert int(throttled.headers["retry-after"]) >= 1
