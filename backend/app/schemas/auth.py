import re

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.common import PHONE_PATTERN, Branch, check_password_bytes, clean_text
from app.schemas.user import UserOut

ROLL_PATTERN = re.compile(r"[A-Z0-9][A-Z0-9/-]*")


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    roll_number: str = Field(min_length=3, max_length=40)
    email: EmailStr
    phone: str = Field(pattern=PHONE_PATTERN)
    batch: int = Field(ge=1990, le=2100)
    branch: Branch
    company: str | None = Field(None, max_length=120)
    designation: str | None = Field(None, max_length=120)
    password: str = Field(min_length=8, max_length=72)
    invite_token: str | None = Field(None, max_length=64, description="From a CDC join link: skips verification")

    @field_validator("name", "company", "designation", mode="before")
    @classmethod
    def strip(cls, value):
        return clean_text(value) if isinstance(value, str) else value

    @field_validator("roll_number", mode="before")
    @classmethod
    def normalize_roll(cls, value):
        return value.strip().upper() if isinstance(value, str) else value

    @field_validator("roll_number")
    @classmethod
    def roll_characters(cls, value):
        # Sign-in treats anything with "@" as an email, so a roll number must never contain one.
        if not ROLL_PATTERN.fullmatch(value):
            raise ValueError("use letters, digits, / or - only.")
        return value

    @field_validator("email", mode="before")
    @classmethod
    def lower_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value):
        return check_password_bytes(value)

    @field_validator("invite_token", mode="before")
    @classmethod
    def blank_token_is_none(cls, value):
        # A client that sends "" for "no invite" registers normally instead of failing.
        return (value.strip() or None) if isinstance(value, str) else value


class LoginIn(BaseModel):
    identifier: str = Field(min_length=3, max_length=255, description="Email or roll number")
    password: str = Field(min_length=1, max_length=72)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut