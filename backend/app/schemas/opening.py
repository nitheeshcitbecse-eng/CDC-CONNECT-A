from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core import clock
from app.schemas.common import (
    DEFAULT_SHORTLIST_SIZE,
    MAX_REQUIRED_SKILLS,
    SHORTLIST_MAX,
    SHORTLIST_MIN,
    OpeningStatusLiteral,
    OpeningTypeLiteral,
    clean_skill_list,
    clean_text,
)
from app.schemas.user import AlumniBrief


class OpeningCreate(BaseModel):
    type: OpeningTypeLiteral
    company: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=120)
    interview_date: date | None = None
    apply_by: date
    location: str = Field(min_length=1, max_length=120)
    batch_from: int = Field(ge=1990, le=2100)
    batch_to: int = Field(ge=1990, le=2100)
    description: str | None = Field(None, max_length=4000)
    # AI shortlisting. Both optional, so clients that don't send them keep working.
    required_skills: list[str] = Field(default_factory=list, max_length=MAX_REQUIRED_SKILLS)
    shortlist_size: int = Field(DEFAULT_SHORTLIST_SIZE, ge=SHORTLIST_MIN, le=SHORTLIST_MAX)

    @field_validator("company", "role", "location", "description", mode="before")
    @classmethod
    def strip(cls, value):
        return clean_text(value) if isinstance(value, str) else value

    @field_validator("required_skills", mode="before")
    @classmethod
    def skills(cls, value):
        return clean_skill_list(value)

    @field_validator("apply_by")
    @classmethod
    def not_in_past(cls, value: date):
        if value < clock.today():
            raise ValueError("apply-by date can't be in the past")
        return value

    @model_validator(mode="after")
    def check_ranges(self):
        if self.batch_from > self.batch_to:
            raise ValueError("'from' batch must be before or equal to 'to' batch")
        if self.interview_date and self.interview_date < self.apply_by:
            raise ValueError("interview date must be on or after the apply-by date")
        return self


class OpeningUpdate(BaseModel):
    type: OpeningTypeLiteral | None = None
    company: str | None = Field(None, min_length=1, max_length=120)
    role: str | None = Field(None, min_length=1, max_length=120)
    interview_date: date | None = None
    apply_by: date | None = None
    location: str | None = Field(None, min_length=1, max_length=120)
    batch_from: int | None = Field(None, ge=1990, le=2100)
    batch_to: int | None = Field(None, ge=1990, le=2100)
    description: str | None = Field(None, max_length=4000)
    status: OpeningStatusLiteral | None = None
    required_skills: list[str] | None = Field(None, max_length=MAX_REQUIRED_SKILLS)
    shortlist_size: int | None = Field(None, ge=SHORTLIST_MIN, le=SHORTLIST_MAX)

    @field_validator("company", "role", "location", "description", mode="before")
    @classmethod
    def strip(cls, value):
        return clean_text(value) if isinstance(value, str) else value

    @field_validator("required_skills", mode="before")
    @classmethod
    def skills(cls, value):
        return clean_skill_list(value)

    @model_validator(mode="after")
    def has_changes(self):
        if not self.model_fields_set:
            raise ValueError("nothing to update")
        return self


class OpeningOut(BaseModel):
    id: int
    type: str
    company: str
    role: str
    interview_date: date | None = None
    apply_by: date
    location: str
    batch_from: int
    batch_to: int
    description: str | None = None
    required_skills: list[str] = Field(default_factory=list)
    shortlist_size: int = DEFAULT_SHORTLIST_SIZE
    status: str
    is_expired: bool
    created_at: datetime | None = None
    applicant_count: int | None = None  # CDC only
    has_applied: bool | None = None  # alumni only
    is_eligible: bool | None = None  # alumni only


class ApplicantOut(BaseModel):
    application_id: int
    applied_at: datetime | None = None
    alumni: AlumniBrief
