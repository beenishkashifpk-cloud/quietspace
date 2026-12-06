"""QuietSpace FastAPI application entrypoint."""

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()
    is_production = settings.APP_ENV == "production"

    application = FastAPI(
        title=settings.APP_NAME,
        version="0.1.0",
        docs_url=None if is_production else "/api/docs",
        openapi_url=None if is_production else "/openapi.json",
        redoc_url=None,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token"],
    )

    sensitive_prefixes = (
        f"{settings.API_V1_PREFIX}/auth",
        f"{settings.API_V1_PREFIX}/users",
    )

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if is_production:
            response.headers["Strict-Transport-Security"] = (
                "max-age=31536000; includeSubDomains"
            )
        if request.url.path.startswith(sensitive_prefixes):
            response.headers["Cache-Control"] = "no-store"
        return response

    application.include_router(api_router, prefix=settings.API_V1_PREFIX)
    return application


app = create_app()
