from functools import lru_cache
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

DEV_JWT_SECRET = "dev-secret-change-me"
# Published in .env.example: never good enough for a real CDC account.
DEFAULT_CDC_ADMIN_PASSWORD = "ChangeMe@123"
# Database hosts that mean "this computer" (db = the docker-compose service).
LOCAL_DB_HOSTS = {None, "", "localhost", "127.0.0.1", "::1", "db"}


def is_local_database(url: str) -> bool:
    """SQLite, or PostgreSQL on this computer / in docker-compose."""
    try:
        parsed = make_url(url)
    except Exception:
        return False
    return parsed.get_backend_name() == "sqlite" or parsed.host in LOCAL_DB_HOSTS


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
    CDC_ADMIN_PASSWORD: str = DEFAULT_CDC_ADMIN_PASSWORD
    CDC_ADMIN_NAME: str = "CDC Placement Cell"

    SEED_DEMO: bool = False

    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 2

    KEEP_AWAKE_URL: str = ""
    KEEP_AWAKE_INTERVAL_SECONDS: int = 600

    # AI resume shortlisting. Groq and OpenAI both go through the openai SDK (Groq is OpenAI-compatible).
    LLM_PROVIDER: Literal["groq", "openai"] = "groq"
    GROQ_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    # A Groq model by default. With LLM_PROVIDER=openai, set a current OpenAI model name.
    LLM_MODEL: str = Field("llama-3.3-70b-versatile", min_length=1)
    # Empty: the temperature parameter is not sent (some newer OpenAI models only accept the default).
    LLM_TEMPERATURE: float | None = Field(None, ge=0, le=2)
    # Applicants whose skill match is below this are never shortlisted, even if fewer than N remain.
    MIN_SKILL_SCORE: int = Field(60, ge=0, le=100)
    # Resumes are read into memory and never written to disk.
    RESUME_MAX_MB: int = Field(5, ge=1, le=20)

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

    @field_validator("LLM_PROVIDER", mode="before")
    @classmethod
    def normalize_provider(cls, value):
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("LLM_TEMPERATURE", mode="before")
    @classmethod
    def blank_temperature(cls, value):
        # "LLM_TEMPERATURE=" in .env means: don't send a temperature.
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @model_validator(mode="after")
    def check_production_secrets(self):
        if self.is_production and (self.JWT_SECRET == DEV_JWT_SECRET or len(self.JWT_SECRET) < 32):
            raise ValueError("Set JWT_SECRET to a random string of at least 32 characters when ENV=production.")
        # Forgetting ENV=production on a server must not leave tokens signed with the public dev secret.
        if self.JWT_SECRET == DEV_JWT_SECRET and not is_local_database(self.DATABASE_URL):
            raise ValueError(
                "JWT_SECRET is not set, and the database is not on this computer. "
                "Set JWT_SECRET to a random string of at least 32 characters."
            )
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

    @property
    def resume_max_bytes(self) -> int:
        return self.RESUME_MAX_MB * 1024 * 1024

    @property
    def llm_api_key(self) -> str:
        """The API key of the chosen LLM provider ("" when it is missing)."""
        return (self.GROQ_API_KEY if self.LLM_PROVIDER == "groq" else self.OPENAI_API_KEY).strip()

    @property
    def llm_api_key_name(self) -> str:
        return "GROQ_API_KEY" if self.LLM_PROVIDER == "groq" else "OPENAI_API_KEY"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
