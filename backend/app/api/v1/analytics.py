"""Focus Intelligence analytics REST endpoints under /api/v1/analytics."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.analytics import (
    AnalyticsOverviewResponse,
    DailyAnalyticsResponse,
    DistractionAnalyticsResponse,
    MonthlyAnalyticsResponse,
    WeeklyAnalyticsResponse,
)
from app.services.analytics_service import (
    get_analytics_overview,
    get_daily_analytics,
    get_distraction_analytics,
    get_monthly_analytics,
    get_weekly_analytics,
)

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse, status_code=status.HTTP_200_OK)
def get_analytics_overview_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> AnalyticsOverviewResponse:
    """Return all 12 Focus Intelligence metrics derived from real user records."""
    return get_analytics_overview(db, current_user)


@router.get("/daily", response_model=DailyAnalyticsResponse, status_code=status.HTTP_200_OK)
def get_daily_analytics_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    days: Annotated[int, Query(ge=1, le=90)] = 14,
) -> DailyAnalyticsResponse:
    """Return continuous daily breakdown in the user's IANA timezone."""
    return get_daily_analytics(db, current_user, days=days)


@router.get("/weekly", response_model=WeeklyAnalyticsResponse, status_code=status.HTTP_200_OK)
def get_weekly_analytics_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    weeks: Annotated[int, Query(ge=1, le=52)] = 8,
) -> WeeklyAnalyticsResponse:
    """Return continuous Monday–Sunday weekly focus/task/distraction series."""
    return get_weekly_analytics(db, current_user, weeks=weeks)


@router.get("/monthly", response_model=MonthlyAnalyticsResponse, status_code=status.HTTP_200_OK)
def get_monthly_analytics_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    months: Annotated[int, Query(ge=1, le=24)] = 6,
) -> MonthlyAnalyticsResponse:
    """Return continuous monthly focus/task/distraction series."""
    return get_monthly_analytics(db, current_user, months=months)


@router.get(
    "/distractions",
    response_model=DistractionAnalyticsResponse,
    status_code=status.HTTP_200_OK,
)
def get_distraction_analytics_endpoint(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    days: Annotated[int, Query(ge=1, le=365)] = 30,
) -> DistractionAnalyticsResponse:
    """Return distraction category share and daily trend over the requested window."""
    return get_distraction_analytics(db, current_user, days=days)
