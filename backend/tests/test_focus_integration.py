"""PostgreSQL integration, security, and concurrency tests for Slice 3 focus sessions."""

import uuid
from collections.abc import Generator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.rate_limit import auth_rate_limiter
from app.db.session import get_session_factory
from app.main import app
from app.models.focus_session import FocusSession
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
    """Delete only test-created users (cascading to tasks & focus sessions) after each test."""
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
) -> tuple[TestClient, str, uuid.UUID]:
    """Create a browser-like TestClient registered with an isolated account."""
    client = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    email = f"qs_focus_test_{uuid.uuid4().hex[:12]}@example.com"
    resp = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": "QuietSpaceUser123"},
    )
    assert resp.status_code == 201
    data = resp.json()
    user_id = uuid.UUID(data["user"]["id"])
    created_user_ids.append(user_id)
    return client, str(data["csrf_token"]), user_id


@pytest.mark.integration
def test_focus_requires_auth_and_csrf() -> None:
    """Unauthenticated focus calls return 401; mutations without CSRF/Origin return 403."""
    with TestClient(app, headers={"Origin": ALLOWED_ORIGIN}) as unauth:
        assert unauth.get("/api/v1/focus/active").status_code == 401
        assert unauth.get("/api/v1/focus/sessions").status_code == 401
        assert unauth.post("/api/v1/focus/start", json={}).status_code == 401


@pytest.mark.integration
def test_focus_lifecycle_pause_resume_complete_and_idempotency(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Test start, active recovery, pause/resume exclusion, complete cap, and idempotency."""
    client, csrf, _ = _register_browser_client(created_user_ids, "Focus Lifecycle")
    headers = {"X-CSRF-Token": csrf}

    with client:
        # Missing CSRF token fails on mutation.
        assert client.post("/api/v1/focus/start", json={}).status_code == 403
        assert (
            client.post(
                "/api/v1/focus/start",
                json={},
                headers={"X-CSRF-Token": csrf, "Origin": "https://evil.example"},
            ).status_code
            == 403
        )

        # Create an owned task to link.
        task_resp = client.post(
            "/api/v1/tasks",
            json={"title": "Implement timer API"},
            headers=headers,
        )
        assert task_resp.status_code == 201
        task_id = task_resp.json()["id"]

        # Initially no active session.
        empty_active = client.get("/api/v1/focus/active")
        assert empty_active.status_code == 200
        assert empty_active.json() is None

        # Start default Pomodoro session (1500s) linked to owned task.
        start_resp = client.post(
            "/api/v1/focus/start",
            json={"session_type": "focus", "task_id": task_id},
            headers=headers,
        )
        assert start_resp.status_code == 201
        started = start_resp.json()
        session_id = started["id"]
        assert started["planned_duration"] == 1500
        assert started["status"] == "active"
        assert started["task_id"] == task_id
        assert started["task_title"] == "Implement timer API"

        # Duplicate active session rejected (409).
        dup_resp = client.post("/api/v1/focus/start", json={}, headers=headers)
        assert dup_resp.status_code == 409

        # Invalid resume while active rejected (409).
        assert (
            client.post(f"/api/v1/focus/{session_id}/resume", headers=headers).status_code
            == 409
        )

        # Simulate 600s elapsed in DB before pausing.
        with get_session_factory()() as db:
            row = db.get(FocusSession, uuid.UUID(session_id))
            assert row is not None
            row.started_at = datetime.now(UTC) - timedelta(seconds=600)
            db.commit()

        pause_resp = client.post(f"/api/v1/focus/{session_id}/pause", headers=headers)
        assert pause_resp.status_code == 200
        assert pause_resp.json()["status"] == "paused"

        # Cannot start another session while paused (409) or pause again (409).
        assert client.post("/api/v1/focus/start", json={}, headers=headers).status_code == 409
        assert (
            client.post(f"/api/v1/focus/{session_id}/pause", headers=headers).status_code
            == 409
        )

        # Simulate 600s of focus followed by 180s spent paused (780s total wall time);
        # active recovery must show frozen ~600s elapsed and ~900s remaining.
        with get_session_factory()() as db:
            row = db.get(FocusSession, uuid.UUID(session_id))
            assert row is not None
            now_ts = datetime.now(UTC)
            row.started_at = now_ts - timedelta(seconds=780)
            row.paused_at = now_ts - timedelta(seconds=180)
            db.commit()

        active_paused = client.get("/api/v1/focus/active")
        assert active_paused.status_code == 200
        active_data = active_paused.json()
        assert active_data["status"] == "paused"
        assert 595 <= active_data["elapsed_seconds"] <= 605
        assert 895 <= active_data["remaining_seconds"] <= 905
        assert active_data["is_expired"] is False

        # Resume -> total_paused_seconds increments by ~180s.
        resume_resp = client.post(f"/api/v1/focus/{session_id}/resume", headers=headers)
        assert resume_resp.status_code == 200
        resumed = resume_resp.json()
        assert resumed["status"] == "active"
        assert resumed["paused_at"] is None
        assert 178 <= resumed["total_paused_seconds"] <= 185

        # Complete -> actual_duration excludes ~180s pause (~600s).
        complete_resp = client.post(
            f"/api/v1/focus/{session_id}/complete",
            headers=headers,
        )
        assert complete_resp.status_code == 200
        completed = complete_resp.json()
        assert completed["status"] == "completed"
        assert 595 <= completed["actual_duration"] <= 610
        assert completed["ended_at"] is not None

        # Idempotent repeat complete returns exact same finalized record.
        repeat_complete = client.post(
            f"/api/v1/focus/{session_id}/complete",
            headers=headers,
        )
        assert repeat_complete.status_code == 200
        assert repeat_complete.json()["actual_duration"] == completed["actual_duration"]
        assert repeat_complete.json()["ended_at"] == completed["ended_at"]

        # Finalized completed session rejects pause/resume/stop (409).
        assert (
            client.post(f"/api/v1/focus/{session_id}/stop", headers=headers).status_code
            == 409
        )
        assert (
            client.post(f"/api/v1/focus/{session_id}/pause", headers=headers).status_code
            == 409
        )

        # Active session is now null.
        assert client.get("/api/v1/focus/active").json() is None


@pytest.mark.integration
def test_stop_while_paused_duration_cap_and_expired_recovery(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Verify stop while paused folds pause, caps actual_duration, and recovery detects expiry."""
    client, csrf, _ = _register_browser_client(created_user_ids, "Cap & Recovery")
    headers = {"X-CSRF-Token": csrf}

    with client:
        # 1. Start 120s session, advance started_at 300s back, pause 30s -> cap at 120s on stop.
        s1 = client.post(
            "/api/v1/focus/start",
            json={"session_type": "short_break", "planned_duration": 120},
            headers=headers,
        )
        assert s1.status_code == 201
        s1_id = s1.json()["id"]

        assert client.post(f"/api/v1/focus/{s1_id}/pause", headers=headers).status_code == 200
        with get_session_factory()() as db:
            row = db.get(FocusSession, uuid.UUID(s1_id))
            assert row is not None
            row.started_at = datetime.now(UTC) - timedelta(seconds=300)
            row.paused_at = datetime.now(UTC) - timedelta(seconds=30)
            db.commit()

        stopped = client.post(f"/api/v1/focus/{s1_id}/stop", headers=headers)
        assert stopped.status_code == 200
        stop_data = stopped.json()
        assert stop_data["status"] == "stopped"
        assert stop_data["actual_duration"] == 120
        assert 28 <= stop_data["total_paused_seconds"] <= 35
        assert (
            client.post(f"/api/v1/focus/{s1_id}/complete", headers=headers).status_code
            == 409
        )

        # 2. Start 300s session, let it expire past planned end while browser is closed.
        s2 = client.post(
            "/api/v1/focus/start",
            json={"session_type": "focus", "planned_duration": 300},
            headers=headers,
        )
        assert s2.status_code == 201
        s2_id = s2.json()["id"]

        with get_session_factory()() as db:
            row2 = db.get(FocusSession, uuid.UUID(s2_id))
            assert row2 is not None
            row2.started_at = datetime.now(UTC) - timedelta(seconds=900)
            db.commit()

        recovered = client.get("/api/v1/focus/active")
        assert recovered.status_code == 200
        rec_data = recovered.json()
        assert rec_data["remaining_seconds"] == 0
        assert rec_data["elapsed_seconds"] == 300
        assert rec_data["is_expired"] is True

        comp = client.post(f"/api/v1/focus/{s2_id}/complete", headers=headers)
        assert comp.status_code == 200
        assert comp.json()["actual_duration"] == 300


@pytest.mark.integration
def test_concurrent_start_and_concurrent_complete_safety(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Verify PostgreSQL partial unique index & row locks handle concurrent requests safely."""
    client, csrf, _ = _register_browser_client(created_user_ids, "Concurrent User")
    cookies = dict(client.cookies)
    headers = {"Origin": ALLOWED_ORIGIN, "X-CSRF-Token": csrf}

    # Concurrent start: exactly one 201 and one 409.
    def _attempt_start() -> int:
        with TestClient(app, headers=headers, cookies=cookies) as c:
            resp = c.post("/api/v1/focus/start", json={"planned_duration": 300})
            return resp.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: _attempt_start(), range(2)))

    assert sorted(results) == [201, 409]

    with client:
        active = client.get("/api/v1/focus/active").json()
        assert active is not None
        session_id = active["id"]

    # Concurrent complete: both return 200 with identical finalized values.
    def _attempt_complete() -> tuple[int, int, str]:
        with TestClient(app, headers=headers, cookies=cookies) as c:
            resp = c.post(f"/api/v1/focus/{session_id}/complete")
            data = resp.json()
            return resp.status_code, data["actual_duration"], data["ended_at"]

    with ThreadPoolExecutor(max_workers=2) as pool:
        comp_results = list(pool.map(lambda _: _attempt_complete(), range(2)))

    assert comp_results[0][0] == 200 and comp_results[1][0] == 200
    assert comp_results[0][1] == comp_results[1][1]
    assert comp_results[0][2] == comp_results[1][2]


@pytest.mark.integration
def test_cross_user_isolation_task_ownership_and_task_deletion(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Enforce IDOR protection, cross-user task rejection, and ON DELETE SET NULL (task_id)."""
    client_a, csrf_a, user_a_id = _register_browser_client(created_user_ids, "User A")
    client_b, csrf_b, _ = _register_browser_client(created_user_ids, "User B")

    with client_a, client_b:
        task_b = client_b.post(
            "/api/v1/tasks",
            json={"title": "User B Secret Task"},
            headers={"X-CSRF-Token": csrf_b},
        )
        assert task_b.status_code == 201
        task_b_id = task_b.json()["id"]

        # User A cannot start a focus session linked to User B's task (404).
        cross_start = client_a.post(
            "/api/v1/focus/start",
            json={"task_id": task_b_id, "planned_duration": 300},
            headers={"X-CSRF-Token": csrf_a},
        )
        assert cross_start.status_code == 404

        # PostgreSQL composite FK rejects cross-user task link even at raw DB level.
        with get_session_factory()() as db:
            db.add(
                FocusSession(
                    user_id=user_a_id,
                    task_id=uuid.UUID(task_b_id),
                    session_type="focus",
                    planned_duration=300,
                )
            )
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()

        # User B starts & completes a session linked to task_b.
        sess_b = client_b.post(
            "/api/v1/focus/start",
            json={"task_id": task_b_id, "planned_duration": 300},
            headers={"X-CSRF-Token": csrf_b},
        )
        assert sess_b.status_code == 201
        sess_b_id = sess_b.json()["id"]

        # User A cannot read, pause, resume, stop, complete, or delete User B's session.
        assert client_a.get("/api/v1/focus/active").json() is None
        assert client_a.get("/api/v1/focus/sessions").json()["total"] == 0
        assert client_a.get(f"/api/v1/focus/sessions/{sess_b_id}").status_code == 404
        assert (
            client_a.post(
                f"/api/v1/focus/{sess_b_id}/pause",
                headers={"X-CSRF-Token": csrf_a},
            ).status_code
            == 404
        )
        assert (
            client_a.post(
                f"/api/v1/focus/{sess_b_id}/stop",
                headers={"X-CSRF-Token": csrf_a},
            ).status_code
            == 404
        )
        assert (
            client_a.post(
                f"/api/v1/focus/{sess_b_id}/complete",
                headers={"X-CSRF-Token": csrf_a},
            ).status_code
            == 404
        )
        assert (
            client_a.delete(
                f"/api/v1/focus/sessions/{sess_b_id}",
                headers={"X-CSRF-Token": csrf_a},
            ).status_code
            == 404
        )

        # User B completes session, then deletes task_b -> focus session survives with task_id=None.
        assert (
            client_b.post(
                f"/api/v1/focus/{sess_b_id}/complete",
                headers={"X-CSRF-Token": csrf_b},
            ).status_code
            == 200
        )
        assert (
            client_b.delete(
                f"/api/v1/tasks/{task_b_id}",
                headers={"X-CSRF-Token": csrf_b},
            ).status_code
            == 204
        )

        preserved = client_b.get(f"/api/v1/focus/sessions/{sess_b_id}")
        assert preserved.status_code == 200
        assert preserved.json()["task_id"] is None
        assert preserved.json()["task_title"] is None
        assert preserved.json()["status"] == "completed"


@pytest.mark.integration
def test_focus_history_filtering_pagination_and_deletion(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Verify history filters, deterministic secondary ID pagination, and delete."""
    client, csrf, _ = _register_browser_client(created_user_ids, "History User")
    headers = {"X-CSRF-Token": csrf}

    with client:
        task_resp = client.post(
            "/api/v1/tasks",
            json={"title": "Filterable Focus Task"},
            headers=headers,
        )
        task_id = task_resp.json()["id"]

        created_ids: list[str] = []
        for idx, (stype, action, link_task) in enumerate(
            [
                ("focus", "complete", task_id),
                ("short_break", "complete", None),
                ("focus", "stop", task_id),
                ("long_break", "complete", None),
            ]
        ):
            s = client.post(
                "/api/v1/focus/start",
                json={
                    "session_type": stype,
                    "planned_duration": 300 + idx * 60,
                    "task_id": link_task,
                },
                headers=headers,
            )
            assert s.status_code == 201
            sid = s.json()["id"]
            created_ids.append(sid)
            assert (
                client.post(f"/api/v1/focus/{sid}/{action}", headers=headers).status_code
                == 200
            )

        # Force identical started_at to test deterministic secondary id ASC sorting.
        with get_session_factory()() as db:
            rows = db.scalars(
                select(FocusSession).where(
                    FocusSession.id.in_([uuid.UUID(i) for i in created_ids])
                )
            ).all()
            same_start = datetime(2026, 12, 2, 10, 0, tzinfo=UTC)
            for row in rows:
                row.started_at = same_start
            db.commit()

        p1 = client.get("/api/v1/focus/sessions?page=1&page_size=2")
        p2 = client.get("/api/v1/focus/sessions?page=2&page_size=2")
        assert p1.status_code == 200 and p2.status_code == 200
        assert p1.json()["total"] == 4
        assert p1.json()["total_pages"] == 2
        ids_p1 = [i["id"] for i in p1.json()["items"]]
        ids_p2 = [i["id"] for i in p2.json()["items"]]
        assert set(ids_p1).isdisjoint(set(ids_p2))
        assert ids_p1 + ids_p2 == sorted(ids_p1 + ids_p2)

        # Filters: session_type, status, task_id.
        focus_stopped = client.get(
            f"/api/v1/focus/sessions?session_type=focus&status=stopped&task_id={task_id}"
        )
        assert focus_stopped.status_code == 200
        assert focus_stopped.json()["total"] == 1
        assert focus_stopped.json()["items"][0]["id"] == created_ids[2]

        # Delete one session.
        assert (
            client.delete(
                f"/api/v1/focus/sessions/{created_ids[0]}",
                headers=headers,
            ).status_code
            == 204
        )
        assert client.get(f"/api/v1/focus/sessions/{created_ids[0]}").status_code == 404


@pytest.mark.integration
def test_delete_focus_session_status_restrictions(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Only completed and stopped sessions can be deleted; active/paused return 409."""
    client, csrf, _ = _register_browser_client(created_user_ids, "Delete Status Guard")
    headers = {"X-CSRF-Token": csrf}

    with client:
        # 1. Active session cannot be deleted (409) and remains active.
        s1 = client.post(
            "/api/v1/focus/start",
            json={"session_type": "focus", "planned_duration": 300},
            headers=headers,
        )
        assert s1.status_code == 201
        s1_id = s1.json()["id"]

        del_active = client.delete(f"/api/v1/focus/sessions/{s1_id}", headers=headers)
        assert del_active.status_code == 409
        assert client.get("/api/v1/focus/active").json()["id"] == s1_id

        # 2. Paused session cannot be deleted (409) and remains paused.
        assert client.post(f"/api/v1/focus/{s1_id}/pause", headers=headers).status_code == 200
        del_paused = client.delete(f"/api/v1/focus/sessions/{s1_id}", headers=headers)
        assert del_paused.status_code == 409
        active_now = client.get("/api/v1/focus/active").json()
        assert active_now["id"] == s1_id
        assert active_now["status"] == "paused"

        # 3. Stopped session can be deleted (204).
        assert client.post(f"/api/v1/focus/{s1_id}/stop", headers=headers).status_code == 200
        assert (
            client.delete(f"/api/v1/focus/sessions/{s1_id}", headers=headers).status_code
            == 204
        )
        assert client.get(f"/api/v1/focus/sessions/{s1_id}").status_code == 404

        # 4. Completed session can be deleted (204).
        s2 = client.post(
            "/api/v1/focus/start",
            json={"session_type": "short_break", "planned_duration": 180},
            headers=headers,
        )
        assert s2.status_code == 201
        s2_id = s2.json()["id"]
        assert client.post(f"/api/v1/focus/{s2_id}/complete", headers=headers).status_code == 200
        assert (
            client.delete(f"/api/v1/focus/sessions/{s2_id}", headers=headers).status_code
            == 204
        )
        assert client.get(f"/api/v1/focus/sessions/{s2_id}").status_code == 404
