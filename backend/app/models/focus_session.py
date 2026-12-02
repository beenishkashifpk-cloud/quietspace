"""Focus session database model and allowed session type/status enumerations."""

import uuid
from datetime import datetime
from enum import StrEnum
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.task import Task
    from app.models.user import User


class FocusSessionType(StrEnum):
    """Supported focus timer session modes."""

    FOCUS = "focus"
    SHORT_BREAK = "short_break"
    LONG_BREAK = "long_break"


class FocusSessionStatus(StrEnum):
    """Supported server-authoritative focus session lifecycle states."""

    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    STOPPED = "stopped"


class FocusSession(Base):
    """Server-authoritative focus or break timer session."""

    __tablename__ = "focus_sessions"
    __table_args__ = (
        # Composite unique key allows Slice 4 distractions to enforce ownership at the DB level.
        UniqueConstraint("id", "user_id", name="uq_focus_sessions_id_user_id"),
        # Enforce cross-user task ownership in PostgreSQL 16 while preserving focus history
        # when a linked task is deleted (only task_id is nulled, user_id remains intact).
        ForeignKeyConstraint(
            ["task_id", "user_id"],
            ["tasks.id", "tasks.user_id"],
            name="fk_focus_sessions_task_user",
            ondelete="SET NULL (task_id)",
        ),
        CheckConstraint(
            "session_type IN ('focus', 'short_break', 'long_break')",
            name="ck_focus_sessions_type_valid",
        ),
        CheckConstraint(
            "status IN ('active', 'paused', 'completed', 'stopped')",
            name="ck_focus_sessions_status_valid",
        ),
        CheckConstraint(
            "planned_duration >= 60 AND planned_duration <= 14400",
            name="ck_focus_sessions_planned_duration_range",
        ),
        CheckConstraint(
            "actual_duration >= 0",
            name="ck_focus_sessions_actual_duration_non_negative",
        ),
        CheckConstraint(
            "total_paused_seconds >= 0",
            name="ck_focus_sessions_total_paused_non_negative",
        ),
        CheckConstraint(
            "(status <> 'paused') OR (paused_at IS NOT NULL)",
            name="ck_focus_sessions_paused_has_timestamp",
        ),
        Index(
            "uq_focus_sessions_one_active_per_user",
            "user_id",
            unique=True,
            postgresql_where=text("status IN ('active', 'paused')"),
        ),
        Index("ix_focus_sessions_task_id", "task_id"),
        Index("ix_focus_sessions_user_id_started_at", "user_id", "started_at"),
        Index("ix_focus_sessions_user_id_status", "user_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    task_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    session_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=FocusSessionType.FOCUS.value,
        server_default=FocusSessionType.FOCUS.value,
    )
    planned_duration: Mapped[int] = mapped_column(Integer, nullable=False)
    actual_duration: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=FocusSessionStatus.ACTIVE.value,
        server_default=FocusSessionStatus.ACTIVE.value,
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    total_paused_seconds: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    user: Mapped["User"] = relationship(back_populates="focus_sessions")
    task: Mapped["Task | None"] = relationship(
        back_populates="focus_sessions",
        overlaps="user,focus_sessions",
    )
