"""Ranking for the AI shortlist (pure function: no database, no LLM)."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from app.services.shortlist import build_shortlist, final_score

APPLIED = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


@dataclass
class FakeApplication:
    id: int
    status: str = "scored"
    final_score: int | None = None
    skill_match_score: int | None = None
    company_comparison: str | None = "similar"
    created_at: datetime | None = None


def scored(app_id: int, skill: int, experience: int, *, comparison: str = "similar", minute: int = 0,
           status: str = "scored") -> FakeApplication:
    return FakeApplication(
        id=app_id,
        status=status,
        final_score=final_score(skill, experience),
        skill_match_score=skill,
        company_comparison=comparison,
        created_at=APPLIED + timedelta(minutes=minute),
    )


def ids(items) -> list[int]:
    return [item.id for item in items]


def test_final_score_weights_skills_70_experience_30_and_rounds_half_up():
    assert final_score(100, 100) == 100
    assert final_score(0, 0) == 0
    assert final_score(80, 70) == 77
    assert final_score(90, 0) == 63
    # 0.7 * 75 + 0.3 * 80 = 76.5: half up (Python's round() would give 76).
    assert final_score(75, 80) == 77


def test_ranks_best_first_and_keeps_the_top_n():
    items = [scored(1, 70, 70), scored(2, 90, 90), scored(3, 80, 60), scored(4, 65, 100)]
    result = build_shortlist(items, size=3, min_skill_score=60)
    # final scores: 1 -> 70, 2 -> 90, 3 -> 74, 4 -> 76
    assert ids(result.shortlist) == [2, 4, 3]


def test_ties_go_to_skill_match_then_to_whoever_applied_first():
    same_final_lower_skill = scored(1, 74, 74, minute=0)  # final 74
    same_final_higher_skill = scored(2, 80, 60, minute=5)  # final 74
    later_twin = scored(3, 80, 60, minute=9)  # final 74, same skill, applied later
    result = build_shortlist([later_twin, same_final_lower_skill, same_final_higher_skill], size=3,
                             min_skill_score=60)
    assert ids(result.shortlist) == [2, 3, 1]


def test_below_the_skill_bar_is_never_shortlisted_even_if_the_list_is_short():
    strong_experience_weak_skills = scored(1, 59, 100)  # final 71, above the others
    good = scored(2, 70, 50)  # final 64
    result = build_shortlist([strong_experience_weak_skills, good], size=3, min_skill_score=60)
    assert ids(result.shortlist) == [2]
    assert ids(result.below_threshold) == [1]


def test_much_stronger_current_company_is_rejected_whatever_the_score():
    star = scored(1, 98, 98, comparison="much_better")
    better = scored(2, 75, 75, comparison="better")
    lower = scored(3, 70, 70, comparison="lower")
    result = build_shortlist([star, better, lower], size=2, min_skill_score=60)
    assert ids(result.shortlist) == [2, 3]
    assert ids(result.rejected_overqualified) == [1]
    assert result.below_threshold == []


def test_overqualified_below_the_bar_is_listed_as_overqualified_only():
    result = build_shortlist([scored(1, 30, 30, comparison="much_better")], size=3, min_skill_score=60)
    assert ids(result.rejected_overqualified) == [1]
    assert result.below_threshold == [] and result.shortlist == []


def test_only_scored_applications_count():
    items = [
        scored(1, 90, 90, status="pending"),
        scored(2, 90, 90, status="processing"),
        scored(3, 90, 90, status="failed"),
        FakeApplication(id=4, status="no_resume"),
        scored(5, 61, 61),
    ]
    result = build_shortlist(items, size=5, min_skill_score=60)
    assert ids(result.shortlist) == [5]


def test_shortlist_shorter_than_n_and_empty_input():
    assert ids(build_shortlist([scored(1, 80, 80)], size=5, min_skill_score=60).shortlist) == [1]
    empty = build_shortlist([], size=3, min_skill_score=60)
    assert empty.shortlist == [] and empty.rejected_overqualified == [] and empty.below_threshold == []
