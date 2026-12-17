"""Resume applications and the AI shortlist.

ResumeEvaluation is the contract for the LLM's reply. It is lenient where a fix is safe (scores
are clamped to 0-100, skill lists tidied, an over-long reason cut short) and strict where it is
not (a missing score or an unknown company comparison fails, and the evaluator retries once).
Resume text is never part of any response.
"""

import math
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.schemas.common import CompanyComparison

MAX_EVALUATED_SKILLS = 30
EVALUATED_SKILL_MAX_LENGTH = 60
MAX_REASON_WORDS = 40
REASON_MAX_LENGTH = 400
COMPANY_MAX_LENGTH = 120
# Ways a model writes "no current company".
_NO_COMPANY = {"", "none", "null", "n/a", "na", "nil", "-", "unknown", "not mentioned", "not specified", "unemployed"}


def _score(value) -> int:
    """A 0-100 integer from a number or numeric text; out-of-range values are clamped."""
    if isinstance(value, bool):
        raise ValueError("must be a number from 0 to 100")
    if isinstance(value, str):
        try:
            value = float(value.strip().rstrip("%"))
        except ValueError:
            raise ValueError("must be a number from 0 to 100") from None
    if not isinstance(value, int | float) or not math.isfinite(value):
        raise ValueError("must be a number from 0 to 100")
    return max(0, min(100, round(value)))


def _skills(value) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        value = value.split(",")
    if not isinstance(value, list):
        raise ValueError("must be a list of skill names")
    skills: list[str] = []
    seen: set[str] = set()
    for item in value:
        if not isinstance(item, str):
            continue
        name = " ".join(item.split())[:EVALUATED_SKILL_MAX_LENGTH]
        if name and name.casefold() not in seen:
            seen.add(name.casefold())
            skills.append(name)
    return skills[:MAX_EVALUATED_SKILLS]


class ResumeEvaluation(BaseModel):
    """What the LLM must return for one resume. The server computes the final score and the ranking."""

    skill_match_score: int = Field(ge=0, le=100)
    experience_relevance_score: int = Field(ge=0, le=100)
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    current_company: str | None = None
    company_comparison: CompanyComparison
    reason: str = Field(min_length=1, max_length=REASON_MAX_LENGTH)

    @field_validator("skill_match_score", "experience_relevance_score", mode="before")
    @classmethod
    def clamp_score(cls, value):
        return _score(value)

    @field_validator("matched_skills", "missing_skills", mode="before")
    @classmethod
    def tidy_skills(cls, value):
        return _skills(value)

    @field_validator("current_company", mode="before")
    @classmethod
    def tidy_company(cls, value):
        if not isinstance(value, str):
            return None
        name = " ".join(value.split())
        return None if name.casefold() in _NO_COMPANY else name[:COMPANY_MAX_LENGTH]

    @field_validator("company_comparison", mode="before")
    @classmethod
    def normalize_comparison(cls, value):
        if value is None:
            return "unknown"
        if isinstance(value, str):
            return value.strip().lower().replace("-", "_").replace(" ", "_")
        return value

    @field_validator("reason", mode="before")
    @classmethod
    def short_reason(cls, value):
        if not isinstance(value, str):
            return value
        words = value.split()
        reason = " ".join(words[:MAX_REASON_WORDS])
        if len(words) > MAX_REASON_WORDS:
            reason += "…"
        return reason[:REASON_MAX_LENGTH]


class ApplicationCreated(BaseModel):
    application_id: int
    status: str


class MyApplicationOut(BaseModel):
    """An alumnus's own application to one opening. No scores: those are for the CDC only."""

    applied: bool
    application_id: int | None = None
    status: str | None = None
    has_resume: bool = False
    applied_at: datetime | None = None


class ShortlistOpening(BaseModel):
    id: int
    company: str
    role: str
    shortlist_size: int
    required_skills: list[str]


class ShortlistStats(BaseModel):
    total: int
    scored: int
    pending: int
    processing: int
    failed: int
    without_resume: int  # one-tap applications from before resumes, never scored


class ShortlistCandidate(BaseModel):
    application_id: int
    name: str
    email: str
    phone: str | None = None
    current_company: str | None = None
    final_score: int
    skill_match_score: int
    experience_relevance_score: int
    matched_skills: list[str]
    missing_skills: list[str]
    reason: str | None = None
    applied_at: datetime | None = None


class RankedCandidate(ShortlistCandidate):
    rank: int


class ShortlistOut(BaseModel):
    opening: ShortlistOpening
    stats: ShortlistStats
    min_skill_score: int
    shortlist: list[RankedCandidate]
    rejected_overqualified: list[ShortlistCandidate]
    below_threshold_count: int
    # The most recent scoring failure, so the CDC knows what "Retry failed" is for.
    last_error: str | None = None


class RescoreOut(BaseModel):
    queued: int
