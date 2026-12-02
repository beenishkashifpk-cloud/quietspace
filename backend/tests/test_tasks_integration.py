"""PostgreSQL integration and security tests for Slice 2 task management."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.rate_limit import auth_rate_limiter
from app.db.session import get_session_factory
from app.main import app
from app.models.task import Task
from app.models.user import User

ALLOWED_ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def reset_rate_limiter() -> Generator[None]:
    """Ensure auth rate-limiter buckets stay isolated between tests."""
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


@pytest.fixture
def created_user_ids() -> Generator[list[uuid.UUID]]:
    """Delete only test-created users (cascading to their tasks) after each test."""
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
) -> tuple[TestClient, str]:
    """Create a browser-like TestClient registered with its own isolated account."""
    client = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    email = f"qs_task_test_{uuid.uuid4().hex[:12]}@example.com"
    resp = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": "QuietSpaceUser123"},
    )
    assert resp.status_code == 201
    data = resp.json()
    created_user_ids.append(uuid.UUID(data["user"]["id"]))
    return client, str(data["csrf_token"])


@pytest.mark.integration
def test_tasks_require_authentication_and_csrf() -> None:
    """Unauthenticated task requests fail with 401; mutations without CSRF fail with 403."""
    with TestClient(app, headers={"Origin": ALLOWED_ORIGIN}) as unauth_client:
        assert unauth_client.get("/api/v1/tasks").status_code == 401
        assert (
            unauth_client.post(
                "/api/v1/tasks",
                json={"title": "Unauthorized"},
            ).status_code
            == 401
        )


@pytest.mark.integration
def test_task_crud_defaults_and_completion_lifecycle(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Verify create defaults, retrieval, partial PATCH, completed_at rules, and delete."""
    client, csrf = _register_browser_client(created_user_ids, "Task Owner")
    headers = {"X-CSRF-Token": csrf}

    with client:
        # Missing X-CSRF-Token on mutation must return 403.
        no_csrf = client.post("/api/v1/tasks", json={"title": "Blocked"})
        assert no_csrf.status_code == 403

        # Disallowed Origin with valid CSRF must return 403.
        bad_origin = client.post(
            "/api/v1/tasks",
            json={"title": "Blocked Origin"},
            headers={"X-CSRF-Token": csrf, "Origin": "https://evil.example"},
        )
        assert bad_origin.status_code == 403

        # Create task with defaults.
        due = (datetime.now(UTC) + timedelta(days=2)).isoformat()
        create_resp = client.post(
            "/api/v1/tasks",
            json={"title": "  Write CIT331 report  ", "due_date": due},
            headers=headers,
        )
        assert create_resp.status_code == 201
        created = create_resp.json()
        task_id = created["id"]

        assert created["title"] == "Write CIT331 report"
        assert created["priority"] == "medium"
        assert created["status"] == "pending"
        assert created["completed_at"] is None
        assert created["due_date"] is not None
        assert "user_id" not in created

        # Unknown field (mass assignment) rejected.
        bad_field = client.post(
            "/api/v1/tasks",
            json={"title": "Sneaky", "completed_at": due},
            headers=headers,
        )
        assert bad_field.status_code == 422

        # Retrieve task by ID.
        get_resp = client.get(f"/api/v1/tasks/{task_id}")
        assert get_resp.status_code == 200
        assert get_resp.json()["id"] == task_id

        # Complete task -> server sets completed_at.
        complete_resp = client.patch(
            f"/api/v1/tasks/{task_id}",
            json={"status": "completed"},
            headers=headers,
        )
        assert complete_resp.status_code == 200
        completed_data = complete_resp.json()
        assert completed_data["status"] == "completed"
        assert completed_data["completed_at"] is not None
        first_completed_at = completed_data["completed_at"]

        # Patching title while still completed preserves completed_at and due_date.
        rename_resp = client.patch(
            f"/api/v1/tasks/{task_id}",
            json={"title": "Write final CIT331 report"},
            headers=headers,
        )
        assert rename_resp.status_code == 200
        assert rename_resp.json()["completed_at"] == first_completed_at
        assert rename_resp.json()["due_date"] is not None

        # Reopening to in_progress clears completed_at.
        reopen_resp = client.patch(
            f"/api/v1/tasks/{task_id}",
            json={"status": "in_progress"},
            headers=headers,
        )
        assert reopen_resp.status_code == 200
        assert reopen_resp.json()["completed_at"] is None

        # Complete again, then transition to cancelled -> completed_at must clear.
        assert (
            client.patch(
                f"/api/v1/tasks/{task_id}",
                json={"status": "completed"},
                headers=headers,
            ).status_code
            == 200
        )
        cancel_resp = client.patch(
            f"/api/v1/tasks/{task_id}",
            json={"status": "cancelled", "due_date": None},
            headers=headers,
        )
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["status"] == "cancelled"
        assert cancel_resp.json()["completed_at"] is None
        assert cancel_resp.json()["due_date"] is None

        # Delete task -> 204, subsequent GET -> 404.
        del_resp = client.delete(f"/api/v1/tasks/{task_id}", headers=headers)
        assert del_resp.status_code == 204
        assert client.get(f"/api/v1/tasks/{task_id}").status_code == 404


@pytest.mark.integration
def test_task_user_isolation_prevents_idor(created_user_ids: list[uuid.UUID]) -> None:
    """User A must never read, list, update, or delete User B's tasks."""
    client_a, csrf_a = _register_browser_client(created_user_ids, "User A")
    client_b, csrf_b = _register_browser_client(created_user_ids, "User B")

    with client_a, client_b:
        create_b = client_b.post(
            "/api/v1/tasks",
            json={"title": "User B Private Task", "priority": "urgent"},
            headers={"X-CSRF-Token": csrf_b},
        )
        assert create_b.status_code == 201
        b_task_id = create_b.json()["id"]

        # User A list must not include User B's task.
        list_a = client_a.get("/api/v1/tasks")
        assert list_a.status_code == 200
        assert list_a.json()["total"] == 0
        assert list_a.json()["items"] == []

        # User A read/update/delete on User B's task ID must return 404.
        assert client_a.get(f"/api/v1/tasks/{b_task_id}").status_code == 404
        assert (
            client_a.patch(
                f"/api/v1/tasks/{b_task_id}",
                json={"title": "Tampered"},
                headers={"X-CSRF-Token": csrf_a},
            ).status_code
            == 404
        )
        assert (
            client_a.delete(
                f"/api/v1/tasks/{b_task_id}",
                headers={"X-CSRF-Token": csrf_a},
            ).status_code
            == 404
        )

        # User B's task remains intact in PostgreSQL.
        still_there = client_b.get(f"/api/v1/tasks/{b_task_id}")
        assert still_there.status_code == 200
        assert still_there.json()["title"] == "User B Private Task"


@pytest.mark.integration
def test_task_filtering_search_sorting_and_stable_pagination(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Verify filters, wildcard-escaped search, priority sort, and deterministic pagination."""
    client, csrf = _register_browser_client(created_user_ids, "Filter User")
    headers = {"X-CSRF-Token": csrf}
    now = datetime.now(UTC)

    with client:
        # 1. Overdue high-priority pending task with literal '%' in title.
        r1 = client.post(
            "/api/v1/tasks",
            json={
                "title": "Finish 100% SQL notes",
                "description": "Review joins",
                "priority": "high",
                "status": "pending",
                "due_date": (now - timedelta(days=1)).isoformat(),
            },
            headers=headers,
        )
        # 2. Future urgent in-progress task.
        r2 = client.post(
            "/api/v1/tasks",
            json={
                "title": "Submit project proposal",
                "description": "Check rubric_v2",
                "priority": "urgent",
                "status": "in_progress",
                "due_date": (now + timedelta(days=3)).isoformat(),
            },
            headers=headers,
        )
        # 3. Past-due but COMPLETED task (must NOT appear as overdue=true).
        r3 = client.post(
            "/api/v1/tasks",
            json={
                "title": "Completed past task",
                "priority": "low",
                "status": "completed",
                "due_date": (now - timedelta(days=2)).isoformat(),
            },
            headers=headers,
        )
        # 4. Pending low-priority task without due date.
        r4 = client.post(
            "/api/v1/tasks",
            json={"title": "Read chapter 4", "priority": "low"},
            headers=headers,
        )
        assert all(r.status_code == 201 for r in (r1, r2, r3, r4))

        # Status & priority filtering.
        filtered = client.get("/api/v1/tasks?status=in_progress&priority=urgent")
        assert filtered.status_code == 200
        assert filtered.json()["total"] == 1
        assert filtered.json()["items"][0]["title"] == "Submit project proposal"

        # Overdue filter excludes completed past tasks.
        overdue_resp = client.get("/api/v1/tasks?overdue=true")
        assert overdue_resp.status_code == 200
        assert overdue_resp.json()["total"] == 1
        assert overdue_resp.json()["items"][0]["title"] == "Finish 100% SQL notes"

        # Escaped LIKE wildcard search: '%' must NOT match all tasks!
        pct_search = client.get("/api/v1/tasks", params={"search": "100%"})
        assert pct_search.status_code == 200
        assert pct_search.json()["total"] == 1
        assert pct_search.json()["items"][0]["title"] == "Finish 100% SQL notes"

        underscore_search = client.get("/api/v1/tasks", params={"search": "rubric_v2"})
        assert underscore_search.status_code == 200
        assert underscore_search.json()["total"] == 1
        assert underscore_search.json()["items"][0]["title"] == "Submit project proposal"

        # SQL injection payload safely treated as literal text.
        sqli_search = client.get("/api/v1/tasks", params={"search": "' OR '1'='1"})
        assert sqli_search.status_code == 200
        assert sqli_search.json()["total"] == 0

        # Logical priority sort descending: urgent -> high -> low -> low.
        prio_sort = client.get("/api/v1/tasks?sort_by=priority&sort_order=desc")
        assert prio_sort.status_code == 200
        priorities = [item["priority"] for item in prio_sort.json()["items"]]
        assert priorities == ["urgent", "high", "low", "low"]

        # Force identical created_at timestamps in DB to test stable secondary ID sort.
        task_ids = [uuid.UUID(r.json()["id"]) for r in (r1, r2, r3, r4)]
        with get_session_factory()() as db:
            rows = db.scalars(select(Task).where(Task.id.in_(task_ids))).all()
            same_time = datetime(2026, 12, 1, 12, 0, tzinfo=UTC)
            for row in rows:
                row.created_at = same_time
            db.commit()

        page1 = client.get("/api/v1/tasks?sort_by=created_at&sort_order=desc&page=1&page_size=2")
        page2 = client.get("/api/v1/tasks?sort_by=created_at&sort_order=desc&page=2&page_size=2")
        assert page1.status_code == 200 and page2.status_code == 200
        assert page1.json()["total"] == 4
        assert page1.json()["total_pages"] == 2

        ids_p1 = [item["id"] for item in page1.json()["items"]]
        ids_p2 = [item["id"] for item in page2.json()["items"]]
        assert len(ids_p1) == 2 and len(ids_p2) == 2
        assert set(ids_p1).isdisjoint(set(ids_p2))
        assert ids_p1 + ids_p2 == sorted(ids_p1 + ids_p2)

        # Invalid pagination and invalid date range rejected cleanly.
        assert client.get("/api/v1/tasks?page=0").status_code == 422
        assert client.get("/api/v1/tasks?page_size=101").status_code == 422
        assert (
            client.get(
                "/api/v1/tasks",
                params={
                    "due_from": (now + timedelta(days=5)).isoformat(),
                    "due_to": now.isoformat(),
                },
            ).status_code
            == 422
        )
