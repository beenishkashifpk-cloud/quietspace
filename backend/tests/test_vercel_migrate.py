"""Unit tests for the Vercel Preview-guarded Alembic migration script."""

from scripts.vercel_migrate import should_run_migrations


def test_should_run_migrations_skips_preview_by_default() -> None:
    """Preview deployments must not migrate the shared database unless opted in."""
    assert should_run_migrations({"VERCEL_ENV": "preview"}) is False
    assert should_run_migrations({"VERCEL_ENV": " PREVIEW "}) is False
    assert (
        should_run_migrations(
            {"VERCEL_ENV": "preview", "ALLOW_PREVIEW_MIGRATIONS": "false"}
        )
        is False
    )


def test_should_run_migrations_allows_production_local_and_opted_in_preview() -> None:
    """Production, local/CI, and explicitly isolated Preview branches must migrate."""
    assert should_run_migrations({"VERCEL_ENV": "production"}) is True
    assert (
        should_run_migrations(
            {"VERCEL_ENV": "preview", "ALLOW_PREVIEW_MIGRATIONS": "true"}
        )
        is True
    )
    assert should_run_migrations({}) is True
