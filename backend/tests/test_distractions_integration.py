"""PostgreSQL integration and security tests for Slice 4 distraction logging."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.rate_limit import auth_rate_limiter
from app.db.session import get_session_factory
from app.main import app
from app.models.distraction import Distraction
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
    """Delete test users and cascade tasks, focus sessions, and distractions."""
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
    client = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    email = f"qs_dist_test_{uuid.uuid4().hex[:12]}@example.com"
    resp = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": "QuietSpaceUser123"},
    )
    assert resp.status_code == 201
    data = resp.json()
    user_id = uuid.UUID(data["user"]["id"])
    created_user_ids.append(user_id)
    return client, data["csrf_token"], user_id


@pytest.mark.integration
def test_distractions_require_auth_and_csrf(
    created_user_ids: list[uuid.UUID],
) -> None:
    anon = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    fake_id = uuid.uuid4()
    assert anon.get("/api/v1/distractions").status_code == 401
    assert (
        anon.post(
            f"/api/v1/focus/{fake_id}/distractions",
            json={"category": "phone"},
        ).status_code
        == 401
    )

    client, csrf, _ = _register_browser_client(created_user_ids, "Auth Guard")
    start_resp = client.post(
        "/api/v1/focus/start",
        headers={"X-CSRF-Token": csrf},
        json={"session_type": "focus"},
    )
    assert start_resp.status_code == 201
    session_id = start_resp.json()["id"]

    # Missing CSRF rejected with 403
    no_csrf_post = client.post(
        f"/api/v1/focus/{session_id}/distractions",
        json={"category": "phone"},
    )
    assert no_csrf_post.status_code == 403

    # Bad Origin rejected with 403
    bad_origin_post = client.post(
        f"/api/v1/focus/{session_id}/distractions",
        headers={"Origin": "https://evil.example", "X-CSRF-Token": csrf},
        json={"category": "phone"},
    )
    assert bad_origin_post.status_code == 403


@pytest.mark.integration
def test_log_filter_paginate_and_delete_distractions(
    created_user_ids: list[uuid.UUID],
) -> None:
    client, csrf, _ = _register_browser_client(created_user_ids, "Logger User")

    task_resp = client.post(
        "/api/v1/tasks",
        headers={"X-CSRF-Token": csrf},
        json={"title": "Draft API documentation"},
    )
    assert task_resp.status_code == 201
    task_id = task_resp.json()["id"]

    s1 = client.post(
        "/api/v1/focus/start",
        headers={"X-CSRF-Token": csrf},
        json={"session_type": "focus", "task_id": task_id},
    ).json()

    d1_resp = client.post(
        f"/api/v1/focus/{s1['id']}/distractions",
        headers={"X-CSRF-Token": csrf},
        json={"category": "phone", "note": "  Call from courier  "},
    )
    assert d1_resp.status_code == 201
    d1 = d1_resp.json()
    assert d1["focus_session_id"] == s1["id"]
    assert d1["session_type"] == "focus"
    assert d1["task_title"] == "Draft API documentation"
    assert d1["category"] == "phone"
    assert d1["note"] == "Call from courier"

    # Log second distraction after completing the session
    assert (
        client.post(
            f"/api/v1/focus/{s1['id']}/complete",
            headers={"X-CSRF-Token": csrf},
        ).status_code
        == 200
    )
    d2_resp = client.post(
        f"/api/v1/focus/{s1['id']}/distractions",
        headers={"X-CSRF-Token": csrf},
        json={"category": "notifications", "note": "Slack ping"},
    )
    assert d2_resp.status_code == 201

    # Second session without task
    s2 = client.post(
        "/api/v1/focus/start",
        headers={"X-CSRF-Token": csrf},
        json={"session_type": "short_break"},
    ).json()
    d3_resp = client.post(
        f"/api/v1/focus/{s2['id']}/distractions",
        headers={"X-CSRF-Token": csrf},
        json={"category": "phone"},
    )
    assert d3_resp.status_code == 201
    d3 = d3_resp.json()

    # List all + verify category counts
    list_all = client.get("/api/v1/distractions?page=1&page_size=2")
    assert list_all.status_code == 200
    body_all = list_all.json()
    assert body_all["total"] == 3
    assert body_all["total_pages"] == 2
    assert len(body_all["items"]) == 2
    counts = {item["category"]: item["count"] for item in body_all["category_counts"]}
    assert counts == {"phone": 2, "notifications": 1}

    # Filter by category & focus_session_id
    filtered = client.get(
        f"/api/v1/distractions?category=phone&focus_session_id={s1['id']}"
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["id"] == d1["id"]

    # Date filter window excludes older entries cleanly when window is in future
    future_iso = (datetime.now(UTC) + timedelta(days=1)).isoformat().replace("+00:00", "Z")
    empty_window = client.get("/api/v1/distractions", params={"date_from": future_iso})
    assert empty_window.status_code == 200
    assert empty_window.json()["total"] == 0

    # Delete distraction with CSRF
    del_no_csrf = client.delete(f"/api/v1/distractions/{d3['id']}")
    assert del_no_csrf.status_code == 403

    del_ok = client.delete(
        f"/api/v1/distractions/{d3['id']}",
        headers={"X-CSRF-Token": csrf},
    )
    assert del_ok.status_code == 204
    assert client.get("/api/v1/distractions").json()["total"] == 2


@pytest.mark.integration
def test_distraction_idor_cascade_and_composite_fk_enforcement(
    created_user_ids: list[uuid.UUID],
) -> None:
    alice, alice_csrf, _ = _register_browser_client(created_user_ids, "Alice")
    bob, bob_csrf, bob_id = _register_browser_client(created_user_ids, "Bob")

    alice_session = alice.post(
        "/api/v1/focus/start",
        headers={"X-CSRF-Token": alice_csrf},
        json={"session_type": "focus"},
    ).json()

    alice_dist = alice.post(
        f"/api/v1/focus/{alice_session['id']}/distractions",
        headers={"X-CSRF-Token": alice_csrf},
        json={"category": "noise", "note": "Street traffic"},
    ).json()

    # Bob cannot log against Alice's session, view it, or delete her distraction -> 404 / empty
    assert (
        bob.post(
            f"/api/v1/focus/{alice_session['id']}/distractions",
            headers={"X-CSRF-Token": bob_csrf},
            json={"category": "phone"},
        ).status_code
        == 404
    )
    assert bob.get("/api/v1/distractions").json()["total"] == 0
    assert (
        bob.delete(
            f"/api/v1/distractions/{alice_dist['id']}",
            headers={"X-CSRF-Token": bob_csrf},
        ).status_code
        == 404
    )

    # Composite FK blocks inserting Bob's distraction referencing Alice's session at DB level
    with get_session_factory()() as db:
        bad = Distraction(
            focus_session_id=uuid.UUID(alice_session["id"]),
            user_id=bob_id,
            category="other",
        )
        db.add(bad)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()

    # Finalizing and deleting Alice's focus session cascades to delete her distraction
    assert (
        alice.post(
            f"/api/v1/focus/{alice_session['id']}/stop",
            headers={"X-CSRF-Token": alice_csrf},
        ).status_code
        == 200
    )
    assert (
        alice.delete(
            f"/api/v1/focus/sessions/{alice_session['id']}",
            headers={"X-CSRF-Token": alice_csrf},
        ).status_code
        == 204
    )
    assert alice.get("/api/v1/distractions").json()["total"] == 0
