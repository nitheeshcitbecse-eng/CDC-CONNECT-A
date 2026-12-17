"""Turn ORM objects into response schemas, including the computed fields."""

from app.models import Application, Opening, Referral, User
from app.schemas import (
    AlumniBrief,
    ApplicantOut,
    OpeningOut,
    RankedCandidate,
    ReferralOut,
    ShortlistCandidate,
    UserOut,
)


def user_out(user: User) -> UserOut:
    return UserOut.model_validate(user)


def alumni_brief(user: User) -> AlumniBrief:
    return AlumniBrief.model_validate(user)


def referral_out(referral: Referral, *, include_alumni: bool = True) -> ReferralOut:
    return ReferralOut(
        id=referral.id,
        company=referral.company,
        role=referral.role,
        job_type=referral.job_type,
        location=referral.location,
        referral_count=referral.referral_count,
        apply_by=referral.apply_by,
        branches=list(referral.branches or []),
        batches=list(referral.batches or []),
        min_cgpa=referral.min_cgpa,
        jd_link=referral.jd_link,
        notes=referral.notes,
        status=referral.status,
        is_expired=referral.is_expired,
        created_at=referral.created_at,
        alumni=alumni_brief(referral.alumni) if include_alumni and referral.alumni else None,
    )


def opening_out(
    opening: Opening,
    *,
    applicant_count: int | None = None,
    has_applied: bool | None = None,
    is_eligible: bool | None = None,
) -> OpeningOut:
    return OpeningOut(
        id=opening.id,
        type=opening.type,
        company=opening.company,
        role=opening.role,
        interview_date=opening.interview_date,
        apply_by=opening.apply_by,
        location=opening.location,
        batch_from=opening.batch_from,
        batch_to=opening.batch_to,
        description=opening.description,
        required_skills=list(opening.required_skills or []),
        shortlist_size=opening.shortlist_size,
        status=opening.status,
        is_expired=opening.is_expired,
        created_at=opening.created_at,
        applicant_count=applicant_count,
        has_applied=has_applied,
        is_eligible=is_eligible,
    )


def applicant_out(application: Application) -> ApplicantOut:
    return ApplicantOut(
        application_id=application.id,
        applied_at=application.created_at,
        alumni=alumni_brief(application.alumni),
    )


def shortlist_candidate(application: Application) -> ShortlistCandidate:
    """A scored applicant with the contact details from their profile. Never the resume text."""
    alumni = application.alumni
    return ShortlistCandidate(
        application_id=application.id,
        name=alumni.name,
        email=alumni.email,
        phone=alumni.phone,
        # The company the AI read on the resume; the profile's when the resume didn't say.
        current_company=application.current_company or alumni.company,
        final_score=application.final_score or 0,
        skill_match_score=application.skill_match_score or 0,
        experience_relevance_score=application.experience_relevance_score or 0,
        matched_skills=list(application.matched_skills or []),
        missing_skills=list(application.missing_skills or []),
        reason=application.reason,
        applied_at=application.created_at,
    )


def ranked_candidate(application: Application, rank: int) -> RankedCandidate:
    return RankedCandidate(rank=rank, **shortlist_candidate(application).model_dump())
