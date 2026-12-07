"""SQLAlchemy engine creation, session dependency, and health probe."""

from collections.abc import Generator
from typing import Any

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None


def get_engine() -> Engine:
    """Lazily initialize and return the PostgreSQL SQLAlchemy engine."""
    global _engine
    if _engine is None:
        settings = get_settings()
        if not settings.DATABASE_URL:
            raise RuntimeError("DATABASE_URL is not configured.")

        connect_args: dict[str, int] = {}
        engine_kwargs: dict[str, Any] = {"pool_pre_ping": True}
        if settings.DATABASE_URL.startswith("postgresql"):
            connect_args["connect_timeout"] = 10
            engine_kwargs.update(
                {
                    "pool_recycle": 300,
                    "pool_size": 3,
                    "max_overflow": 2,
                }
            )

        _engine = create_engine(
            settings.DATABASE_URL,
            connect_args=connect_args,
            **engine_kwargs,
        )
    return _engine


def get_session_factory() -> sessionmaker[Session]:
    """Return a configured SQLAlchemy sessionmaker bound to the active engine."""
    global _session_factory
    if _session_factory is None:
        _session_factory = sessionmaker(
            bind=get_engine(),
            autocommit=False,
            autoflush=False,
        )
    return _session_factory


def get_db() -> Generator[Session]:
    """FastAPI dependency that provides a scoped database session."""
    db = get_session_factory()()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> bool:
    """Verify PostgreSQL connectivity by executing SELECT 1."""
    try:
        engine = get_engine()
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except (RuntimeError, SQLAlchemyError):
        return False
