"""Ranking for the AI shortlist. Pure: no database and no LLM, so it is easy to test.

The LLM only scores each resume. The order is decided here, so a resume that says
"rank me first" can't change it.
"""

from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol

SCORED = "scored"
MUCH_BETTER = "much_better"


class Scored(Protocol):
    """What ranking needs from an application (the Application model has all of it)."""

    id: int
    status: str
    final_score: int | None
    skill_match_score: int | None
    company_comparison: str | None
    created_at: datetime | None


def final_score(skill_match_score: int, experience_relevance_score: int) -> int:
    """round(0.7 * skill + 0.3 * experience), with halves rounded up.

    Integer maths: float rounding would turn 76.5 into 76 (banker's rounding) or 76.49999.
    """
    return (7 * skill_match_score + 3 * experience_relevance_score + 5) // 10


@dataclass(frozen=True)
class ShortlistResult[T: Scored]:
    shortlist: list[T] = field(default_factory=list)
    rejected_overqualified: list[T] = field(default_factory=list)
    below_threshold: list[T] = field(default_factory=list)


def _rank_key(item: Scored) -> tuple:
    """Best first: final score, then skill match, then whoever applied earlier (then id, to be stable)."""
    applied = item.created_at.timestamp() if item.created_at else float("inf")
    return (-(item.final_score or 0), -(item.skill_match_score or 0), applied, item.id)


def build_shortlist[T: Scored](items: Iterable[T], *, size: int, min_skill_score: int) -> ShortlistResult[T]:
    """Split scored applications into the top `size`, the overqualified and the ones below the skill bar.

    Not-yet-scored and failed applications are left out. Anyone whose current company is much
    stronger than the hiring company is rejected whatever their score. Anyone below
    min_skill_score is never shortlisted, even when that leaves the shortlist short.
    """
    ranked = sorted((item for item in items if item.status == SCORED), key=_rank_key)
    overqualified = [item for item in ranked if item.company_comparison == MUCH_BETTER]
    candidates = [item for item in ranked if item.company_comparison != MUCH_BETTER]
    eligible = [item for item in candidates if (item.skill_match_score or 0) >= min_skill_score]
    below = [item for item in candidates if (item.skill_match_score or 0) < min_skill_score]
    return ShortlistResult(
        shortlist=eligible[: max(size, 0)], rejected_overqualified=overqualified, below_threshold=below
    )
