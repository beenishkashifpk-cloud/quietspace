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


def test_settings_normalizes_postgres_urls_and_cors_trailing_slashes() -> None:
    """Managed Render postgres:// and postgresql:// URLs must normalize to +psycopg."""
    assert (
        Settings(DATABASE_URL="postgres://u:p@host:5432/db").DATABASE_URL
        == "postgresql+psycopg://u:p@host:5432/db"
    )
    assert (
        Settings(DATABASE_URL="postgresql://u:p@host:5432/db").DATABASE_URL
        == "postgresql+psycopg://u:p@host:5432/db"
    )
    assert (
        Settings(DATABASE_URL="postgresql+psycopg://u:p@host:5432/db").DATABASE_URL
        == "postgresql+psycopg://u:p@host:5432/db"
    )
    settings = Settings(
        CORS_ORIGINS="https://app.example.com/ , https://other.example.com"
    )
    assert settings.cors_origins_list == [
        "https://app.example.com",
        "https://other.example.com",
    ]
