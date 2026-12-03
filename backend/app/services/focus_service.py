"""Server-authoritative business logic and PostgreSQL queries for focus sessions."""

import math
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, func, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.focus_session import FocusSession, FocusSessionStatus, FocusSessionType
from app.models.task import Task
from app.models.user import User
from app.schemas.focus import (
    LONG_BREAK_DEFAULT_SECONDS,
    FocusSessionListResponse,
    FocusSessionPublic,
    FocusSessionStartRequest,
)


def resolve_default_planned_duration(session_type: FocusSessionType, user: User) -> int:
    """Resolve default session duration in seconds from session mode and user preferences."""
    if session_type == FocusSessionType.FOCUS:
        return user.preferred_focus_minutes * 60
    if session_type == FocusSessionType.SHORT_BREAK:
        return user.preferred_break_minutes * 60
    return LONG_BREAK_DEFAULT_SECONDS


def compute_session_timing(
    session: FocusSession,
    now: datetime,
) -> tuple[int, int, bool]:
    """Compute (elapsed_seconds, remaining_seconds, is_expired) from server timestamps."""
    if session.status in (
        FocusSessionStatus.COMPLETED.value,
        FocusSessionStatus.STOPPED.value,
    ):
        elapsed = session.actual_duration
        remaining = max(0, session.planned_duration - elapsed)
        return elapsed, remaining, False

    total_paused = session.total_paused_seconds
    if session.status == FocusSessionStatus.PAUSED.value and session.paused_at is not None:
        total_paused += max(0, int((now - session.paused_at).total_seconds()))

    raw_elapsed = max(0, int((now - session.started_at).total_seconds()) - total_paused)
    capped_elapsed = min(session.planned_duration, raw_elapsed)
    remaining = max(0, session.planned_duration - raw_elapsed)
    is_expired = raw_elapsed >= session.planned_duration
    return capped_elapsed, remaining, is_expired


def finalize_session_duration(session: FocusSession, now: datetime) -> tuple[int, int]:
    """Compute (total_paused_seconds, capped_actual_duration) on stop or complete."""
    total_paused = session.total_paused_seconds
    if session.status == FocusSessionStatus.PAUSED.value and session.paused_at is not None:
        total_paused += max(0, int((now - session.paused_at).total_seconds()))

    raw_elapsed = max(0, int((now - session.started_at).total_seconds()) - total_paused)
    actual_duration = min(session.planned_duration, max(0, raw_elapsed))
    return total_paused, actual_duration


def serialize_focus_session(
    session: FocusSession,
    now: datetime | None = None,
) -> FocusSessionPublic:
    """Convert an ORM FocusSession into FocusSessionPublic with server timing snapshot."""
    server_now = now if now is not None else datetime.now(UTC)
    elapsed_seconds, remaining_seconds, is_expired = compute_session_timing(
        session, server_now
    )
    return FocusSessionPublic(
        id=session.id,
        task_id=session.task_id,
        task_title=session.task.title if session.task is not None else None,
        session_type=FocusSessionType(session.session_type),
        planned_duration=session.planned_duration,
        actual_duration=session.actual_duration,
        status=FocusSessionStatus(session.status),
        started_at=session.started_at,
        paused_at=session.paused_at,
        total_paused_seconds=session.total_paused_seconds,
        ended_at=session.ended_at,
        created_at=session.created_at,
        updated_at=session.updated_at,
        elapsed_seconds=elapsed_seconds,
        remaining_seconds=remaining_seconds,
        is_expired=is_expired,
        server_now=server_now,
    )


def _get_owned_session(
    db: Session,
    user_id: UUID,
    session_id: UUID,
    *,
    for_update: bool = False,
) -> FocusSession:
    """Load an owned focus session, optionally acquiring a PostgreSQL row lock."""
    stmt = (
        select(FocusSession)
        .options(selectinload(FocusSession.task))
        .where(
            FocusSession.id == session_id,
            FocusSession.user_id == user_id,
        )
    )
    if for_update:
        stmt = stmt.with_for_update(of=FocusSession)

    session = db.scalar(stmt)
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Focus session not found.",
        )
    return session


def start_focus_session(
    db: Session,
    user: User,
    payload: FocusSessionStartRequest,
) -> FocusSessionPublic:
    """Start a new active focus or break session for the authenticated user."""
    planned_duration = (
        payload.planned_duration
        if payload.planned_duration is not None
        else resolve_default_planned_duration(payload.session_type, user)
    )

    if payload.task_id is not None:
        owned_task = db.scalar(
            select(Task).where(
                Task.id == payload.task_id,
                Task.user_id == user.id,
            )
        )
        if owned_task is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found.",
            )

    existing_active = db.scalar(
        select(FocusSession.id).where(
            FocusSession.user_id == user.id,
            FocusSession.status.in_(
                [FocusSessionStatus.ACTIVE.value, FocusSessionStatus.PAUSED.value]
            ),
        )
    )
    if existing_active is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active or paused focus session already exists.",
        )

    now = datetime.now(UTC)
    session = FocusSession(
        user_id=user.id,
        task_id=payload.task_id,
        session_type=payload.session_type.value,
        planned_duration=planned_duration,
        actual_duration=0,
        status=FocusSessionStatus.ACTIVE.value,
        started_at=now,
        paused_at=None,
        total_paused_seconds=0,
        ended_at=None,
    )
    db.add(session)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = getattr(getattr(exc.orig, "diag", None), "constraint_name", "") or ""
        if "uq_focus_sessions_one_active_per_user" in constraint_name or (
            db.scalar(
                select(FocusSession.id).where(
                    FocusSession.user_id == user.id,
                    FocusSession.status.in_(
                        [FocusSessionStatus.ACTIVE.value, FocusSessionStatus.PAUSED.value]
                    ),
                )
            )
            is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An active or paused focus session already exists.",
            ) from exc
        if "fk_focus_sessions_task_user" in constraint_name:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to start focus session due to a conflicting state.",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to start focus session.",
        ) from exc

    loaded = _get_owned_session(db, user.id, session.id)
    return serialize_focus_session(loaded)


def get_active_focus_session(db: Session, user_id: UUID) -> FocusSessionPublic | None:
    """Return the user's current active or paused focus session for recovery, if any."""
    session = db.scalar(
        select(FocusSession)
        .options(selectinload(FocusSession.task))
        .where(
            FocusSession.user_id == user_id,
            FocusSession.status.in_(
                [FocusSessionStatus.ACTIVE.value, FocusSessionStatus.PAUSED.value]
            ),
        )
    )
    if session is None:
        return None
    return serialize_focus_session(session)


def pause_focus_session(
    db: Session,
    user_id: UUID,
    session_id: UUID,
) -> FocusSessionPublic:
    """Pause an active focus session using a row-level lock."""
    session = _get_owned_session(db, user_id, session_id, for_update=True)

    if session.status != FocusSessionStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot pause a focus session with status '{session.status}'.",
        )

    now = datetime.now(UTC)
    session.status = FocusSessionStatus.PAUSED.value
    session.paused_at = now

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to pause focus session.",
        ) from exc

    db.refresh(session)
    return serialize_focus_session(session, now=now)


def resume_focus_session(
    db: Session,
    user_id: UUID,
    session_id: UUID,
) -> FocusSessionPublic:
    """Resume a paused focus session and add elapsed pause time to total_paused_seconds."""
    session = _get_owned_session(db, user_id, session_id, for_update=True)

    if session.status != FocusSessionStatus.PAUSED.value or session.paused_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot resume a focus session with status '{session.status}'.",
        )

    now = datetime.now(UTC)
    pause_delta = max(0, int((now - session.paused_at).total_seconds()))
    session.total_paused_seconds += pause_delta
    session.paused_at = None
    session.status = FocusSessionStatus.ACTIVE.value

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to resume focus session.",
        ) from exc

    db.refresh(session)
    return serialize_focus_session(session, now=now)


def complete_focus_session(
    db: Session,
    user_id: UUID,
    session_id: UUID,
) -> FocusSessionPublic:
    """Complete a focus session idempotently under a PostgreSQL row lock."""
    session = _get_owned_session(db, user_id, session_id, for_update=True)

    if session.status == FocusSessionStatus.COMPLETED.value:
        return serialize_focus_session(session)

    if session.status == FocusSessionStatus.STOPPED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Stopped focus sessions cannot be completed.",
        )

    now = datetime.now(UTC)
    total_paused, actual_duration = finalize_session_duration(session, now)
    session.total_paused_seconds = total_paused
    session.paused_at = None
    session.actual_duration = actual_duration
    session.ended_at = now
    session.status = FocusSessionStatus.COMPLETED.value

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to complete focus session.",
        ) from exc

    db.refresh(session)
    return serialize_focus_session(session, now=now)


def stop_focus_session(
    db: Session,
    user_id: UUID,
    session_id: UUID,
) -> FocusSessionPublic:
    """Stop an active or paused focus session and record capped actual_duration."""
    session = _get_owned_session(db, user_id, session_id, for_update=True)

    if session.status not in (
        FocusSessionStatus.ACTIVE.value,
        FocusSessionStatus.PAUSED.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot stop a focus session with status '{session.status}'.",
        )

    now = datetime.now(UTC)
    total_paused, actual_duration = finalize_session_duration(session, now)
    session.total_paused_seconds = total_paused
    session.paused_at = None
    session.actual_duration = actual_duration
    session.ended_at = now
    session.status = FocusSessionStatus.STOPPED.value

    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to stop focus session.",
        ) from exc

    db.refresh(session)
    return serialize_focus_session(session, now=now)


def list_focus_sessions(
    db: Session,
    user_id: UUID,
    *,
    session_status: FocusSessionStatus | None = None,
    session_type: FocusSessionType | None = None,
    task_id: UUID | None = None,
    page: int = 1,
    page_size: int = 20,
) -> FocusSessionListResponse:
    """List paginated focus session history owned by the authenticated user."""
    conditions: list[ColumnElement[bool]] = [FocusSession.user_id == user_id]

    if session_status is not None:
        conditions.append(FocusSession.status == session_status.value)

    if session_type is not None:
        conditions.append(FocusSession.session_type == session_type.value)

    if task_id is not None:
        conditions.append(FocusSession.task_id == task_id)

    total = db.scalar(select(func.count(FocusSession.id)).where(*conditions)) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        select(FocusSession)
        .options(selectinload(FocusSession.task))
        .where(*conditions)
        .order_by(FocusSession.started_at.desc(), FocusSession.id.asc())
        .offset(offset)
        .limit(page_size)
    ).all()

    now = datetime.now(UTC)
    return FocusSessionListResponse(
        items=[serialize_focus_session(row, now=now) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_focus_session_by_id(
    db: Session,
    user_id: UUID,
    session_id: UUID,
) -> FocusSessionPublic:
    """Fetch a single focus session scoped strictly to the authenticated user."""
    session = _get_owned_session(db, user_id, session_id)
    return serialize_focus_session(session)


def delete_focus_session(db: Session, user_id: UUID, session_id: UUID) -> None:
    """Delete a finalized (completed or stopped) focus session owned by the user."""
    session = _get_owned_session(db, user_id, session_id, for_update=True)
    if session.status not in (
        FocusSessionStatus.COMPLETED.value,
        FocusSessionStatus.STOPPED.value,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot delete a focus session with status '{session.status}'. "
                "Stop or complete it first."
            ),
        )

    db.delete(session)
    try:
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete focus session.",
        ) from exc
