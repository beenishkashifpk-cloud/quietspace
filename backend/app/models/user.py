"""User database model."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

import sqlalchemy as sa
from sqlalchemy import Boolean, CheckConstraint, DateTime, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.focus_session import FocusSession
    from app.models.session import UserSession
    from app.models.task import Task


class User(Base):
    """Registered QuietSpace user account."""

    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "preferred_focus_minutes >= 1 AND preferred_focus_minutes <= 180",
            name="ck_users_preferred_focus_minutes_range",
        ),
        CheckConstraint(
            "preferred_break_minutes >= 1 AND preferred_break_minutes <= 60",
            name="ck_users_preferred_break_minutes_range",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, server_default="UTC")
    preferred_focus_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="25"
    )
    preferred_break_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="5"
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa.true())
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    sessions: Mapped[list["UserSession"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    tasks: Mapped[list["Task"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    focus_sessions: Mapped[list["FocusSession"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
