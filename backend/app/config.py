from functools import lru_cache
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_JWT_SECRET = "dev-secret-change-me"


class Settings(BaseSettings):
    """Every setting comes from the environment or backend/.env (see .env.example)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "CDC Connect"
    COLLEGE_NAME: str = "Chennai Institute of Technology"
    ENV: str = "development"
    LOG_LEVEL: str = "INFO"
    # The college's time zone: when an apply-by date passes, and the times in CSV exports.
    TIMEZONE: str = "Asia/Kolkata"

    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@localhost:5432/cdc_connect"
    # Apply pending Alembic migrations on startup. Turn off to run `alembic upgrade head` yourself.
    AUTO_MIGRATE: bool = True

    JWT_SECRET: str = DEV_JWT_SECRET
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 24 * 7

    # Browsers only: the native mobile app is not subject to CORS.
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:8081"

    CDC_ADMIN_EMAIL: str = "cdc@citchennai.net"
    CDC_ADMIN_PASSWORD: str = "ChangeMe@123"
    CDC_ADMIN_NAME: str = "CDC Placement Cell"

    SEED_DEMO: bool = False

    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 2

    KEEP_AWAKE_URL: str = ""
    KEEP_AWAKE_INTERVAL_SECONDS: int = 600

    @field_validator("DATABASE_URL")
    @classmethod
    def normalize_db_url(cls, value: str) -> str:
        # Hosting providers hand out postgres:// URLs; SQLAlchemy needs the driver name.
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value[len("postgres://"):]
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value[len("postgresql://"):]
        return value

    @field_validator("TIMEZONE")
    @classmethod
    def known_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError(f"TIMEZONE {value!r} is not a known time zone, e.g. Asia/Kolkata.") from None
        return value

    @model_validator(mode="after")
    def check_production_secrets(self):
        if self.is_production and (self.JWT_SECRET == DEV_JWT_SECRET or len(self.JWT_SECRET) < 32):
            raise ValueError("Set JWT_SECRET to a random string of at least 32 characters when ENV=production.")
        # bcrypt refuses longer passwords: say so here instead of failing in startup seeding.
        if len(self.CDC_ADMIN_PASSWORD.encode("utf-8")) > 72:
            raise ValueError("CDC_ADMIN_PASSWORD must be at most 72 bytes.")
        return self

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.ENV.lower() == "production"

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_MB * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
