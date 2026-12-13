from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.schemas.common import PHONE_PATTERN, AccountStatusLiteral, Branch, check_password_bytes, clean_text


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    status: str
    name: str
    email: str
    roll_number: str | None = None
    phone: str | None = None
    batch: int | None = None
    branch: str | None = None
    company: str | None = None
    designation: str | None = None
    avatar_url: str | None = None
    created_at: datetime | None = None


class AlumniBrief(BaseModel):
    """Contact card the CDC sees on referrals and applications."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    phone: str | None = None
    batch: int | None = None
    branch: str | None = None
    company: str | None = None
    designation: str | None = None
    avatar_url: str | None = None


class ProfileUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=120)
    email: EmailStr | None = None
    phone: str | None = Field(None, pattern=PHONE_PATTERN)
    batch: int | None = Field(None, ge=1990, le=2100)
    branch: Branch | None = None
    company: str | None = Field(None, max_length=120)
    designation: str | None = Field(None, max_length=120)

    @field_validator("name", "company", "designation", mode="before")
    @classmethod
    def strip(cls, value):
        return clean_text(value) if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def lower_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("new_password")
    @classmethod
    def password_fits_bcrypt(cls, value):
        return check_password_bytes(value)


class AlumniStatusUpdate(BaseModel):
    status: AccountStatusLiteral