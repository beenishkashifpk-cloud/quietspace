"""Distraction ORM model tied strictly to user ownership and a focus session."""

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKeyConstraint,
    Index,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DistractionCategory(StrEnum):
    """Approved MVP distraction categories."""

    PHONE = "phone"
    SOCIAL_MEDIA = "social_media"
    NOTIFICATIONS = "notifications"
    NOISE = "noise"
    OTHER_PEOPLE = "other_people"
    TIREDNESS = "tiredness"
    PERSONAL_INTERRUPTION = "personal_interruption"
    OTHER = "other"


class Distraction(Base):
    """Interruption event logged against a user's focus session."""

    __tablename__ = "distractions"
    __table_args__ = (
        ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        ForeignKeyConstraint(
            ["focus_session_id", "user_id"],
            ["focus_sessions.id", "focus_sessions.user_id"],
            name="fk_distractions_session_user",
            ondelete="CASCADE",
        ),
        CheckConstraint(
            "category IN ("
            "'phone', 'social_media', 'notifications', 'noise', "
            "'other_people', 'tiredness', 'personal_interruption', 'other'"
            ")",
            name="ck_distractions_category_valid",
        ),
        CheckConstraint(
            "note IS NULL OR char_length(note) <= 500",
            name="ck_distractions_note_length",
        ),
        Index("ix_distractions_user_id", "user_id"),
        Index("ix_distractions_user_id_logged_at", "user_id", "logged_at"),
        Index("ix_distractions_user_id_category", "user_id", "category"),
        Index("ix_distractions_focus_session_id", "focus_session_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    focus_session_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        nullable=False,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        nullable=False,
    )
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    logged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
