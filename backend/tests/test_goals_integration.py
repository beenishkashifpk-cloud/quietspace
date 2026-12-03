"""PostgreSQL integration and security tests for Slice 5 goals endpoints."""

import uuid
from collections.abc import Generator
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.rate_limit import auth_rate_limiter
from app.db.session import get_session_factory
from app.main import app
from app.models.focus_session import FocusSession
from app.models.task import Task
from app.models.user import User

ALLOWED_ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def reset_rate_limiter() -> Generator[None]:
    """Keep in-memory login rate limiter isolated."""
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


@pytest.fixture
def created_user_ids() -> Generator[list[uuid.UUID]]:
    """Clean up test users and cascaded child entities after each test."""
    ids: list[uuid.UUID] = []
    yield ids

    if not ids:
        return

    with get_session_factory()() as db:
        users = db.scalars(select(User).where(User.id.in_(ids))).all()
        for user in users:
            db.delete(user)
        db.commit()


def _register_browser_client(
    created_user_ids: list[uuid.UUID],
    name: str,
    *,
    timezone: str = "UTC",
) -> tuple[TestClient, str, uuid.UUID]:
    client = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    email = f"qs_goal_test_{uuid.uuid4().hex[:12]}@example.com"
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "name": name,
            "email": email,
            "password": "QuietSpaceUser123",
            "timezone": timezone,
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    user_id = uuid.UUID(data["user"]["id"])
    created_user_ids.append(user_id)
    return client, data["csrf_token"], user_id


@pytest.mark.integration
def test_goals_require_auth_csrf_and_prevent_idor(
    created_user_ids: list[uuid.UUID],
) -> None:
    anon = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    assert anon.get("/api/v1/goals").status_code == 401

    alice, alice_csrf, _ = _register_browser_client(created_user_ids, "Alice")
    bob, bob_csrf, _ = _register_browser_client(created_user_ids, "Bob")

    # Missing CSRF rejected
    assert (
        alice.post(
            "/api/v1/goals",
            json={"title": "Weekly focus", "target_value": 120},
        ).status_code
        == 403
    )

    create_resp = alice.post(
        "/api/v1/goals",
        headers={"X-CSRF-Token": alice_csrf},
        json={"title": "Weekly focus", "target_value": 120},
    )
    assert create_resp.status_code == 201
    goal_id = create_resp.json()["id"]

    # Bob receives 404 for GET, PATCH, DELETE on Alice's goal
    assert bob.get(f"/api/v1/goals/{goal_id}").status_code == 404
    assert (
        bob.patch(
            f"/api/v1/goals/{goal_id}",
            headers={"X-CSRF-Token": bob_csrf},
            json={"title": "Hijacked"},
        ).status_code
        == 404
    )
    assert (
        bob.delete(
            f"/api/v1/goals/{goal_id}",
            headers={"X-CSRF-Token": bob_csrf},
        ).status_code
        == 404
    )
    assert bob.get("/api/v1/goals").json()["total"] == 0


@pytest.mark.integration
def test_activity_backed_goals_timezone_filtering_and_archive_freeze(
    created_user_ids: list[uuid.UUID],
) -> None:
    # America/New_York is UTC-5 in December: 2026-12-03 01:00Z is Dec 2 local time!
    client, csrf, user_id = _register_browser_client(
        created_user_ids, "NY User", timezone="America/New_York"
    )

    # Seed focus sessions (focus vs break) and completed tasks cleanly in PostgreSQL
    with get_session_factory()() as db:
        # 2026-12-03 15:00Z = 10:00 EST on 2026-12-03 (in window) -> 50 focus mins
        db.add(
            FocusSession(
                user_id=user_id,
                session_type="focus",
                planned_duration=3600,
                actual_duration=3000,
                status="completed",
                started_at=datetime(2026, 12, 3, 14, 0, tzinfo=UTC),
                ended_at=datetime(2026, 12, 3, 15, 0, tzinfo=UTC),
            )
        )
        # Short break should NEVER count toward focus_minutes
        db.add(
            FocusSession(
                user_id=user_id,
                session_type="short_break",
                planned_duration=300,
                actual_duration=300,
                status="completed",
                started_at=datetime(2026, 12, 3, 15, 0, tzinfo=UTC),
                ended_at=datetime(2026, 12, 3, 15, 5, tzinfo=UTC),
            )
        )
        # 2026-12-03 01:30Z = 20:30 EST on 2026-12-02 (BEFORE Dec 3 local!)
        db.add(
            FocusSession(
                user_id=user_id,
                session_type="focus",
                planned_duration=1500,
                actual_duration=1500,
                status="completed",
                started_at=datetime(2026, 12, 3, 1, 0, tzinfo=UTC),
                ended_at=datetime(2026, 12, 3, 1, 30, tzinfo=UTC),
            )
        )
        # Active session should not count yet
        db.add(
            FocusSession(
                user_id=user_id,
                session_type="focus",
                planned_duration=1500,
                actual_duration=0,
                status="active",
                started_at=datetime(2026, 12, 3, 16, 0, tzinfo=UTC),
            )
        )
        # Completed tasks: 2 inside Dec 3 EST, 1 in Dec 2 EST, 1 pending
        db.add(
            Task(
                user_id=user_id,
                title="Inside Dec 3 EST #1",
                status="completed",
                completed_at=datetime(2026, 12, 3, 18, 0, tzinfo=UTC),
            )
        )
        db.add(
            Task(
                user_id=user_id,
                title="Inside Dec 3 EST #2",
                status="completed",
                completed_at=datetime(2026, 12, 4, 4, 30, tzinfo=UTC),  # 23:30 EST Dec 3
            )
        )
        db.add(
            Task(
                user_id=user_id,
                title="Dec 2 EST task",
                status="completed",
                completed_at=datetime(2026, 12, 3, 4, 30, tzinfo=UTC),  # 23:30 EST Dec 2
            )
        )
        db.add(
            Task(
                user_id=user_id,
                title="Pending task",
                status="pending",
                completed_at=None,
            )
        )
        db.commit()

    focus_goal_resp = client.post(
        "/api/v1/goals",
        headers={"X-CSRF-Token": csrf},
        json={
            "title": "Dec 3 Deep Work",
            "period_type": "daily",
            "metric_type": "focus_minutes",
            "target_value": 100,
            "start_date": "2026-12-03",
            "end_date": "2026-12-03",
        },
    )
    assert focus_goal_resp.status_code == 201
    focus_goal = focus_goal_resp.json()
    assert focus_goal["current_value"] == 50
    assert focus_goal["progress_percentage"] == 50.0

    tasks_goal_resp = client.post(
        "/api/v1/goals",
        headers={"X-CSRF-Token": csrf},
        json={
            "title": "Dec 3 Tasks",
            "period_type": "daily",
            "metric_type": "tasks_completed",
            "target_value": 4,
            "start_date": "2026-12-03",
            "end_date": "2026-12-03",
        },
    )
    assert tasks_goal_resp.status_code == 201
    tasks_goal = tasks_goal_resp.json()
    assert tasks_goal["current_value"] == 2
    assert tasks_goal["progress_percentage"] == 50.0

    # Cannot update current_value manually on focus_minutes goal
    bad_manual_patch = client.patch(
        f"/api/v1/goals/{focus_goal['id']}",
        headers={"X-CSRF-Token": csrf},
        json={"current_value": 99},
    )
    assert bad_manual_patch.status_code == 422

    # Archive focus_goal -> freezes current_value at 50 even if more focus minutes happen
    archive_resp = client.patch(
        f"/api/v1/goals/{focus_goal['id']}",
        headers={"X-CSRF-Token": csrf},
        json={"status": "archived"},
    )
    assert archive_resp.status_code == 200
    assert archive_resp.json()["status"] == "archived"
    assert archive_resp.json()["current_value"] == 50

    with get_session_factory()() as db:
        db.add(
            FocusSession(
                user_id=user_id,
                session_type="focus",
                planned_duration=1800,
                actual_duration=1800,
                status="stopped",
                started_at=datetime(2026, 12, 3, 20, 0, tzinfo=UTC),
                ended_at=datetime(2026, 12, 3, 20, 30, tzinfo=UTC),
            )
        )
        db.commit()

    archived_read = client.get(f"/api/v1/goals/{focus_goal['id']}")
    assert archived_read.status_code == 200
    assert archived_read.json()["current_value"] == 50


@pytest.mark.integration
def test_manual_goal_crud_expired_flag_and_filters(
    created_user_ids: list[uuid.UUID],
) -> None:
    client, csrf, _ = _register_browser_client(created_user_ids, "Manual User")

    yesterday = date.today() - timedelta(days=2)
    yesterday_end = date.today() - timedelta(days=1)

    manual_resp = client.post(
        "/api/v1/goals",
        headers={"X-CSRF-Token": csrf},
        json={
            "title": "Read 5 research papers",
            "description": "Literature review",
            "period_type": "weekly",
            "metric_type": "manual",
            "target_value": 5,
            "current_value": 2,
            "start_date": yesterday.isoformat(),
            "end_date": yesterday_end.isoformat(),
        },
    )
    assert manual_resp.status_code == 201
    manual_goal = manual_resp.json()
    assert manual_goal["current_value"] == 2
    assert manual_goal["progress_percentage"] == 40.0
    assert manual_goal["is_expired"] is True

    # Increment manual value and mark completed
    patch_resp = client.patch(
        f"/api/v1/goals/{manual_goal['id']}",
        headers={"X-CSRF-Token": csrf},
        json={"current_value": 5, "status": "completed"},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()
    assert updated["current_value"] == 5
    assert updated["progress_percentage"] == 100.0
    assert updated["status"] == "completed"
    assert updated["is_expired"] is False

    # Filter list by status=completed and period_type=weekly
    filtered = client.get("/api/v1/goals?status=completed&period_type=weekly")
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["id"] == manual_goal["id"]

    # Delete goal -> 204
    del_resp = client.delete(
        f"/api/v1/goals/{manual_goal['id']}",
        headers={"X-CSRF-Token": csrf},
    )
    assert del_resp.status_code == 204
    assert client.get(f"/api/v1/goals/{manual_goal['id']}").status_code == 404
