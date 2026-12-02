"""Unit and API tests for Slice 0 backend foundation (no database required)."""

import pytest
from fastapi.testclient import TestClient

from app.api.v1 import health as health_module
from app.core.config import Settings
from app.main import app


def test_health_returns_ok_when_database_is_connected(monkeypatch: pytest.MonkeyPatch) -> None:
    """Health endpoint should return 200 when the DB probe succeeds."""
    monkeypatch.setattr(health_module, "check_database_connection", lambda: True)

    with TestClient(app) as client:
        response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"


def test_health_returns_503_when_database_is_unavailable(monkeypatch: pytest.MonkeyPatch) -> None:
    """Health endpoint should return 503 without leaking connection details."""
    monkeypatch.setattr(health_module, "check_database_connection", lambda: False)

    with TestClient(app) as client:
        response = client.get("/api/v1/health")

    assert response.status_code == 503
    assert response.json() == {"status": "degraded", "database": "unavailable"}


def test_settings_rejects_wildcard_cors_origin() -> None:
    """Wildcard CORS origins must be rejected when credentials are enabled."""
    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        Settings(CORS_ORIGINS="*")
