"""PostgreSQL integration tests for Slice 6 Focus Intelligence analytics endpoints."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.rate_limit import auth_rate_limiter
from app.db.session import get_session_factory
from app.main import app
from app.models.distraction import Distraction
from app.models.focus_session import FocusSession
from app.models.goal import Goal
from app.models.task import Task
from app.models.user import User
from app.services.analytics_service import get_daily_analytics

ALLOWED_ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def reset_rate_limiter() -> Generator[None]:
    """Keep login rate limiter clean across tests."""
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


@pytest.fixture
def created_user_ids() -> Generator[list[uuid.UUID]]:
    """Delete test users and cascaded entities after each test."""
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
    name: str,
    *,
    timezone: str = "UTC",
) -> tuple[TestClient, str, uuid.UUID]:
    client = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    email = f"qs_analytics_{uuid.uuid4().hex[:12]}@example.com"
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
def test_analytics_requires_auth_and_handles_empty_data_safely(
    created_user_ids: list[uuid.UUID],
) -> None:
    anon = TestClient(app, headers={"Origin": ALLOWED_ORIGIN})
    for path in (
        "/api/v1/analytics/overview",
        "/api/v1/analytics/daily",
        "/api/v1/analytics/weekly",
        "/api/v1/analytics/monthly",
        "/api/v1/analytics/distractions",
    ):
        assert anon.get(path).status_code == 401

    client, _, _ = _register_client(
        created_user_ids, "Empty User", timezone="America/New_York"
    )
    overview = client.get("/api/v1/analytics/overview")
    assert overview.status_code == 200
    body = overview.json()
    assert body["timezone"] == "America/New_York"
    assert body["total_focus_seconds"] == 0
    assert body["total_focus_sessions"] == 0
    assert body["average_session_seconds"] == 0
    assert body["task_completion_rate"] == 0.0
    assert body["goal_completion_rate"] == 0.0
    assert body["most_productive_hour_window"] is None
    assert body["most_common_distraction"] is None
    assert body["focus_consistency_days"] == 0
    assert body["current_streak_days"] == 0
    assert body["week_over_week_comparison"]["status"] == "insufficient_baseline"
    assert body["week_over_week_comparison"]["percentage_change"] is None

    daily = client.get("/api/v1/analytics/daily?days=7")
    assert daily.status_code == 200
    assert len(daily.json()["items"]) == 7

    weekly = client.get("/api/v1/analytics/weekly?weeks=4")
    assert weekly.status_code == 200
    assert len(weekly.json()["items"]) == 4

    monthly = client.get("/api/v1/analytics/monthly?months=3")
    assert monthly.status_code == 200
    assert len(monthly.json()["items"]) == 3

    distractions = client.get("/api/v1/analytics/distractions?days=14")
    assert distractions.status_code == 200
    assert distractions.json()["total_distractions"] == 0
    assert distractions.json()["distractions_per_session"] is None


@pytest.mark.integration
def test_analytics_excludes_breaks_cancelled_tasks_archived_goals_and_isolates_users(
    created_user_ids: list[uuid.UUID],
) -> None:
    alice, _, alice_id = _register_client(
        created_user_ids, "Alice Analytics", timezone="America/New_York"
    )
    bob, _, _ = _register_client(created_user_ids, "Bob Empty")

    now_utc = datetime.now(UTC)
    two_hours_ago = now_utc - timedelta(hours=2)
    ten_days_ago = now_utc - timedelta(days=10)

    with get_session_factory()() as db:
        # 2 finalized focus sessions today (1500s + 900s = 2400s), plus break/active ignored
        s1 = FocusSession(
            user_id=alice_id,
            session_type="focus",
            planned_duration=1500,
            actual_duration=1500,
            status="completed",
            started_at=two_hours_ago,
            ended_at=two_hours_ago + timedelta(minutes=25),
        )
        s2 = FocusSession(
            user_id=alice_id,
            session_type="focus",
            planned_duration=1500,
            actual_duration=900,
            status="stopped",
            started_at=two_hours_ago + timedelta(minutes=30),
            ended_at=two_hours_ago + timedelta(minutes=45),
        )
        # Prior week focus session (1200s -> creates baseline!)
        s_prev = FocusSession(
            user_id=alice_id,
            session_type="focus",
            planned_duration=1200,
            actual_duration=1200,
            status="completed",
            started_at=ten_days_ago,
            ended_at=ten_days_ago + timedelta(minutes=20),
        )
        # Short break (must NOT count in focus totals/counts)
        s_break = FocusSession(
            user_id=alice_id,
            session_type="short_break",
            planned_duration=300,
            actual_duration=300,
            status="completed",
            started_at=now_utc - timedelta(minutes=10),
            ended_at=now_utc - timedelta(minutes=5),
        )
        # Active session (must NOT count in finalized totals)
        s_active = FocusSession(
            user_id=alice_id,
            session_type="focus",
            planned_duration=1500,
            actual_duration=0,
            status="active",
            started_at=now_utc - timedelta(minutes=3),
        )
        db.add_all([s1, s2, s_prev, s_break, s_active])
        db.flush()

        # Tasks: 1 completed, 1 pending, 1 cancelled -> completion_rate = 1/2 = 50.0%
        db.add_all(
            [
                Task(
                    user_id=alice_id,
                    title="Completed task",
                    status="completed",
                    completed_at=now_utc - timedelta(minutes=15),
                ),
                Task(user_id=alice_id, title="Open task", status="pending"),
                Task(user_id=alice_id, title="Cancelled task", status="cancelled"),
            ]
        )

        # Goals: 1 completed, 1 active, 1 archived -> completion_rate = 1/2 = 50.0%
        db.add_all(
            [
                Goal(
                    user_id=alice_id,
                    title="Done goal",
                    period_type="weekly",
                    metric_type="manual",
                    target_value=1,
                    current_value=1,
                    start_date=now_utc.date(),
                    end_date=now_utc.date(),
                    status="completed",
                ),
                Goal(
                    user_id=alice_id,
                    title="Active goal",
                    period_type="weekly",
                    metric_type="focus_minutes",
                    target_value=100,
                    start_date=now_utc.date(),
                    end_date=now_utc.date(),
                    status="active",
                ),
                Goal(
                    user_id=alice_id,
                    title="Archived goal",
                    period_type="weekly",
                    metric_type="manual",
                    target_value=5,
                    current_value=2,
                    start_date=now_utc.date(),
                    end_date=now_utc.date(),
                    status="archived",
                ),
            ]
        )

        # Distractions: 2 phone, 1 noise -> phone is most common (66.7%)
        db.add_all(
            [
                Distraction(
                    user_id=alice_id,
                    focus_session_id=s1.id,
                    category="phone",
                    logged_at=now_utc - timedelta(minutes=30),
                ),
                Distraction(
                    user_id=alice_id,
                    focus_session_id=s2.id,
                    category="phone",
                    logged_at=now_utc - timedelta(minutes=20),
                ),
                Distraction(
                    user_id=alice_id,
                    focus_session_id=s2.id,
                    category="noise",
                    logged_at=now_utc - timedelta(minutes=10),
                ),
            ]
        )
        db.commit()

    overview_resp = alice.get("/api/v1/analytics/overview")
    assert overview_resp.status_code == 200
    overview = overview_resp.json()

    # 1500 + 900 + 1200 = 3600 seconds across 3 finalized focus sessions (avg 1200s)
    assert overview["total_focus_seconds"] == 3600
    assert overview["total_focus_sessions"] == 3
    assert overview["average_session_seconds"] == 1200
    assert overview["task_completion_rate"] == 50.0
    assert overview["planned_vs_completed_tasks"] == {
        "total_tasks": 3,
        "eligible_tasks": 2,
        "completed_tasks": 1,
        "pending_tasks": 1,
        "in_progress_tasks": 0,
        "cancelled_tasks": 1,
    }
    assert overview["goal_completion_rate"] == 50.0
    assert overview["active_goals_count"] == 1
    assert overview["completed_goals_count"] == 1
    assert overview["most_common_distraction"] == {
        "category": "phone",
        "count": 2,
        "share_percentage": 66.7,
    }
    assert overview["most_productive_hour_window"] is not None
    assert overview["most_productive_hour_window"]["focus_seconds"] >= 1500
    assert overview["focus_consistency_days"] >= 2

    dist_resp = alice.get("/api/v1/analytics/distractions?days=30")
    assert dist_resp.status_code == 200
    dist_data = dist_resp.json()
    assert dist_data["total_distractions"] == 3
    assert dist_data["focus_sessions_in_window"] == 3
    assert dist_data["distractions_per_session"] == 1.0
    assert dist_data["categories"][0]["category"] == "phone"

    # Bob sees strictly zero data
    bob_overview = bob.get("/api/v1/analytics/overview").json()
    assert bob_overview["total_focus_seconds"] == 0
    assert bob_overview["total_focus_sessions"] == 0
    assert bob_overview["most_common_distraction"] is None


@pytest.mark.integration
def test_analytics_respects_iana_dst_midnight_boundaries(
    created_user_ids: list[uuid.UUID],
) -> None:
    """Verify 2026-03-08 America/New_York spring-forward EST->EDT day attribution."""
    _, _, user_id = _register_client(
        created_user_ids, "DST User", timezone="America/New_York"
    )

    with get_session_factory()() as db:
        user = db.get(User, user_id)
        assert user is not None

        # 2026-03-08 04:30Z is 2026-03-07 23:30 EST (March 7 local!)
        # 2026-03-09 03:30Z is 2026-03-08 23:30 EDT (March 8 local because EDT=UTC-4!)
        db.add_all(
            [
                FocusSession(
                    user_id=user_id,
                    session_type="focus",
                    planned_duration=1500,
                    actual_duration=1500,
                    status="completed",
                    started_at=datetime(2026, 3, 8, 4, 0, tzinfo=UTC),
                    ended_at=datetime(2026, 3, 8, 4, 30, tzinfo=UTC),
                ),
                FocusSession(
                    user_id=user_id,
                    session_type="focus",
                    planned_duration=1800,
                    actual_duration=1800,
                    status="completed",
                    started_at=datetime(2026, 3, 9, 3, 0, tzinfo=UTC),
                    ended_at=datetime(2026, 3, 9, 3, 30, tzinfo=UTC),
                ),
            ]
        )
        db.commit()

        res = get_daily_analytics(
            db,
            user,
            days=2,
            now_utc=datetime(2026, 3, 9, 3, 45, tzinfo=UTC),  # March 8 23:45 EDT
        )
        by_day = {pt.date.isoformat(): pt.focus_seconds for pt in res.items}
        assert by_day == {
            "2026-03-07": 1500,
            "2026-03-08": 1800,
        }
