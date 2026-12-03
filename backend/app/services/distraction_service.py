"""Business logic for distraction logging and ownership-enforced queries."""

import math
from datetime import datetime
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.distraction import Distraction, DistractionCategory
from app.models.focus_session import FocusSession, FocusSessionType
from app.models.task import Task
from app.schemas.distraction import (
    DistractionCategoryCount,
    DistractionCreateRequest,
    DistractionListResponse,
    DistractionPublic,
)


def _to_public(
    distraction: Distraction,
    session_type: str | None,
    task_title: str | None,
) -> DistractionPublic:
    return DistractionPublic(
        id=distraction.id,
        focus_session_id=distraction.focus_session_id,
        session_type=FocusSessionType(session_type) if session_type else None,
        task_title=task_title,
        category=DistractionCategory(distraction.category),
        note=distraction.note,
        logged_at=distraction.logged_at,
        created_at=distraction.created_at,
    )


def create_distraction(
    db: Session,
    user_id: UUID,
    session_id: UUID,
    payload: DistractionCreateRequest,
) -> DistractionPublic:
    """Log a distraction against an existing focus session owned by the user."""
    row = db.execute(
        select(FocusSession, Task.title)
        .outerjoin(Task, FocusSession.task_id == Task.id)
        .where(
            FocusSession.id == session_id,
            FocusSession.user_id == user_id,
        )
    ).first()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Focus session not found.",
        )

    focus_session, task_title = row
    distraction = Distraction(
        focus_session_id=focus_session.id,
        user_id=user_id,
        category=payload.category.value,
        note=payload.note,
    )
    db.add(distraction)
    db.commit()
    db.refresh(distraction)

    return _to_public(distraction, focus_session.session_type, task_title)


def list_distractions(
    db: Session,
    user_id: UUID,
    *,
    category: DistractionCategory | None = None,
    focus_session_id: UUID | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    page: int = 1,
    page_size: int = 20,
) -> DistractionListResponse:
    """List paginated distractions and per-category counts for the authenticated user."""
    base_conditions = [Distraction.user_id == user_id]
    if focus_session_id is not None:
        base_conditions.append(Distraction.focus_session_id == focus_session_id)
    if date_from is not None:
        base_conditions.append(Distraction.logged_at >= date_from)
    if date_to is not None:
        base_conditions.append(Distraction.logged_at <= date_to)

    summary_rows = db.execute(
        select(Distraction.category, func.count(Distraction.id))
        .where(*base_conditions)
        .group_by(Distraction.category)
    ).all()
    counts_map = {str(cat): int(cnt) for cat, cnt in summary_rows}
    category_counts = [
        DistractionCategoryCount(category=cat, count=counts_map.get(cat.value, 0))
        for cat in DistractionCategory
        if counts_map.get(cat.value, 0) > 0
    ]
    category_counts.sort(key=lambda item: (-item.count, item.category.value))

    list_conditions = list(base_conditions)
    if category is not None:
        list_conditions.append(Distraction.category == category.value)

    total = int(
        db.scalar(select(func.count(Distraction.id)).where(*list_conditions)) or 0
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    offset = (page - 1) * page_size

    rows = db.execute(
        select(Distraction, FocusSession.session_type, Task.title)
        .join(
            FocusSession,
            (Distraction.focus_session_id == FocusSession.id)
            & (Distraction.user_id == FocusSession.user_id),
        )
        .outerjoin(Task, FocusSession.task_id == Task.id)
        .where(*list_conditions)
        .order_by(Distraction.logged_at.desc(), Distraction.id.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    items = [
        _to_public(distraction, session_type, task_title)
        for distraction, session_type, task_title in rows
    ]

    return DistractionListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        category_counts=category_counts,
    )


def delete_distraction(db: Session, user_id: UUID, distraction_id: UUID) -> None:
    """Delete an ownership-verified distraction log entry."""
    distraction = db.scalar(
        select(Distraction).where(
            Distraction.id == distraction_id,
            Distraction.user_id == user_id,
        )
    )
    if distraction is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Distraction not found.",
        )

    db.delete(distraction)
    db.commit()
