from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core import clock
from app.schemas.common import Branch, JobType, ReferralStatusLiteral, clean_text
from app.schemas.user import AlumniBrief


def _check_link(value: str | None) -> str | None:
    value = clean_text(value)
    if value and not value.startswith(("http://", "https://")):
        raise ValueError("must start with http:// or https://")
    return value


def _check_batches(values: list[int] | None) -> list[int] | None:
    if values is None:
        return None
    for year in values:
        if not 2000 <= year <= 2100:
            raise ValueError("batch years must be between 2000 and 2100")
    return sorted(set(values))


class ReferralCreate(BaseModel):
    company: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=120)
    job_type: JobType
    location: str = Field(min_length=1, max_length=120)
    referral_count: int = Field(ge=1, le=100)
    apply_by: date
    branches: list[Branch] = Field(min_length=1)
    batches: list[int] = Field(min_length=1, max_length=6)
    min_cgpa: float | None = Field(None, ge=0, le=10)
    jd_link: str | None = Field(None, max_length=500)
    notes: str | None = Field(None, max_length=2000)

    @field_validator("company", "role", "location", "notes", mode="before")
    @classmethod
    def strip(cls, value):
        return clean_text(value) if isinstance(value, str) else value

    @field_validator("jd_link")
    @classmethod
    def link(cls, value):
        return _check_link(value)

    @field_validator("batches")
    @classmethod
    def batches_valid(cls, value):
        return _check_batches(value)

    @field_validator("branches")
    @classmethod
    def dedupe_branches(cls, value):
        return list(dict.fromkeys(value))

    @field_validator("apply_by")
    @classmethod
    def not_in_past(cls, value: date):
        if value < clock.today():
            raise ValueError("apply-by date can't be in the past")
        return value


class ReferralUpdate(BaseModel):
    company: str | None = Field(None, min_length=1, max_length=120)
    role: str | None = Field(None, min_length=1, max_length=120)
    job_type: JobType | None = None
    location: str | None = Field(None, min_length=1, max_length=120)
    referral_count: int | None = Field(None, ge=1, le=100)
    apply_by: date | None = None
    branches: list[Branch] | None = Field(None, min_length=1)
    batches: list[int] | None = Field(None, min_length=1, max_length=6)
    min_cgpa: float | None = Field(None, ge=0, le=10)
    jd_link: str | None = Field(None, max_length=500)
    notes: str | None = Field(None, max_length=2000)
    status: ReferralStatusLiteral | None = None

    @field_validator("company", "role", "location", "notes", mode="before")
    @classmethod
    def strip(cls, value):
        return clean_text(value) if isinstance(value, str) else value

    @field_validator("jd_link")
    @classmethod
    def link(cls, value):
        return _check_link(value)

    @field_validator("batches")
    @classmethod
    def batches_valid(cls, value):
        return _check_batches(value)

    @field_validator("branches")
    @classmethod
    def dedupe_branches(cls, value):
        return None if value is None else list(dict.fromkeys(value))

    @model_validator(mode="after")
    def has_changes(self):
        if not self.model_fields_set:
            raise ValueError("nothing to update")
        return self


class ReferralOut(BaseModel):
    id: int
    company: str
    role: str
    job_type: str
    location: str
    referral_count: int
    apply_by: date
    branches: list[str]
    batches: list[int]
    min_cgpa: float | None = None
    jd_link: str | None = None
    notes: str | None = None
    status: str
    is_expired: bool
    created_at: datetime | None = None
    alumni: AlumniBrief | None = None