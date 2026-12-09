"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Look for .env in backend/ first, then repo root, so uvicorn works from either directory.
BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent
_DEV_ONLY_RATE_LIMIT_SECRET = "quietspace-dev-rate-limit-secret-not-for-production"


class Settings(BaseSettings):
    """Typed runtime configuration for QuietSpace."""

    APP_NAME: str = "QuietSpace API"
    APP_ENV: str = "development"
    API_V1_PREFIX: str = "/api/v1"
    DATABASE_URL: str = ""
    CORS_ORIGINS: str = "http://localhost:5173"

    SESSION_COOKIE_NAME: str = "quietspace_session"
    CSRF_COOKIE_NAME: str = "quietspace_csrf"
    SESSION_TTL_HOURS: int = 168  # 7 days
    COOKIE_SECURE: bool | None = None

    RATE_LIMIT_SECRET: str = ""
    AUTH_RATE_LIMIT_MAX_ATTEMPTS: int = 5
    AUTH_RATE_LIMIT_ACCOUNT_MAX_ATTEMPTS: int = 10
    AUTH_RATE_LIMIT_WINDOW_SECONDS: int = 60
    AUTH_RATE_LIMIT_CLEANUP_INTERVAL_SECONDS: int = 300
    AUTH_RATE_LIMIT_CLEANUP_BATCH_SIZE: int = 500

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("DATABASE_URL")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Ensure managed PostgreSQL URLs use the installed psycopg v3 driver."""
        cleaned = value.strip()
        if cleaned.startswith("postgres://"):
            return cleaned.replace("postgres://", "postgresql+psycopg://", 1)
        if cleaned.startswith("postgresql://"):
            return cleaned.replace("postgresql://", "postgresql+psycopg://", 1)
        return cleaned

    @field_validator("CORS_ORIGINS")
    @classmethod
    def validate_cors_origins(cls, value: str) -> str:
        """Disallow wildcard CORS origins when credentialed cookies are used."""
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if "*" in origins:
            raise ValueError("CORS_ORIGINS cannot contain '*' when credentials are enabled.")
        return value

    @property
    def cors_origins_list(self) -> list[str]:
        """Return cleaned list of allowed CORS origin URLs without trailing slashes."""
        return [
            origin.strip().rstrip("/")
            for origin in self.CORS_ORIGINS.split(",")
            if origin.strip()
        ]

    @property
    def use_secure_cookies(self) -> bool:
        """Require Secure cookies in production unless explicitly overridden."""
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.APP_ENV == "production"

    @property
    def effective_rate_limit_secret(self) -> str:
        """Return server-side HMAC key for rate-limit buckets, failing closed in prod."""
        cleaned = self.RATE_LIMIT_SECRET.strip()
        if len(cleaned) >= 32:
            return cleaned
        if self.APP_ENV == "production":
            raise RuntimeError(
                "RATE_LIMIT_SECRET must be set to at least 32 characters in production."
            )
        return cleaned or _DEV_ONLY_RATE_LIMIT_SECRET


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
