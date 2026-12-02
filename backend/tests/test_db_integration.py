"""PostgreSQL integration tests for Slice 0 Part B (requires live PostgreSQL)."""

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.db.session import check_database_connection
from app.main import app


@pytest.mark.integration
def test_postgres_health_integration() -> None:
    """Verify real PostgreSQL connectivity via SELECT 1 and /api/v1/health."""
    settings = get_settings()
    assert settings.DATABASE_URL.startswith("postgresql"), (
        "DATABASE_URL must point to PostgreSQL before running integration tests."
    )
    assert check_database_connection() is True

    with TestClient(app) as client:
        response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}
