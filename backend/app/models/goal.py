"""Goal ORM model supporting activity-backed and manual focus/task targets."""

import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class GoalPeriodType(StrEnum):
    """Supported goal cadences."""

    DAILY = "daily"
    WEEKLY = "weekly"
    MONTHLY = "monthly"


class GoalMetricType(StrEnum):
    """Supported goal progress measurement sources."""

    FOCUS_MINUTES = "focus_minutes"
    TASKS_COMPLETED = "tasks_completed"
    MANUAL = "manual"


class GoalStatus(StrEnum):
    """Lifecycle states for a goal."""

    ACTIVE = "active"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class Goal(Base):
    """User-owned goal evaluated within a timezone-bounded calendar window."""

    __tablename__ = "goals"
    __table_args__ = (
        ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        CheckConstraint(
            "period_type IN ('daily', 'weekly', 'monthly')",
            name="ck_goals_period_type_valid",
        ),
        CheckConstraint(
            "metric_type IN ('focus_minutes', 'tasks_completed', 'manual')",
            name="ck_goals_metric_type_valid",
        ),
        CheckConstraint(
            "status IN ('active', 'completed', 'archived')",
            name="ck_goals_status_valid",
        ),
        CheckConstraint(
            "target_value >= 1 AND target_value <= 100000",
            name="ck_goals_target_value_positive",
        ),
        CheckConstraint(
            "current_value >= 0 AND current_value <= 1000000",
            name="ck_goals_current_value_non_negative",
        ),
        CheckConstraint(
            "end_date >= start_date",
            name="ck_goals_date_range_valid",
        ),
        Index("ix_goals_user_id", "user_id"),
        Index("ix_goals_user_id_status", "user_id", "status"),
        Index("ix_goals_user_id_dates", "user_id", "start_date", "end_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    period_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default=GoalPeriodType.WEEKLY.value,
    )
    metric_type: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        server_default=GoalMetricType.FOCUS_MINUTES.value,
    )
    target_value: Mapped[int] = mapped_column(Integer, nullable=False)
    current_value: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default="0",
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default=GoalStatus.ACTIVE.value,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
