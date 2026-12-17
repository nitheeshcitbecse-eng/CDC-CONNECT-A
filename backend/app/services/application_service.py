"""Applying with a resume, and the CDC's AI shortlist for an opening.

The PDF is read into memory, its text extracted and stored only until the AI has scored it
(services/resume_scoring.py). The file itself is never written anywhere.
"""

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, defer, joinedload
from starlette.requests import Request

from app.config import settings
from app.core.errors import Conflict
from app.models import Application, ApplicationStatus, Opening, User
from app.schemas import MyApplicationOut, ShortlistOpening, ShortlistOut, ShortlistStats
from app.services import opening_service, pdf_text
from app.services.shortlist import build_shortlist
from app.utils.serializers import ranked_candidate, shortlist_candidate
from app.utils.upload import InMemoryFile, read_file_field

RESUME_FIELD = "resume"
ALREADY_APPLIED = "You've already applied to this opening."
APPLIED_WITHOUT_RESUME = (
    "You applied to this opening without a resume. Withdraw that application, then apply again with your resume."
)
RETRYABLE = (ApplicationStatus.PENDING, ApplicationStatus.FAILED)


async def read_resume_upload(request: Request) -> InMemoryFile:
    """The "resume" file of a multipart request, in memory. 413 past RESUME_MAX_MB."""
    return await read_file_field(
        request,
        RESUME_FIELD,
        max_bytes=settings.resume_max_bytes,
        too_large_message=pdf_text.too_large_message(settings.RESUME_MAX_MB),
    )


def _own_application(db: Session, opening_id: int, alumni_id: int) -> Application | None:
    return db.scalar(
        select(Application)
        .options(defer(Application.resume_text))
        .where(Application.opening_id == opening_id, Application.alumni_id == alumni_id)
    )


def submit_application(db: Session, opening_id: int, alumni: User, upload: InMemoryFile) -> Application:
    """Check the opening and the PDF, then save the application as "pending" with the resume text."""
    opening = opening_service.get_opening(db, opening_id)
    opening_service.check_can_apply(opening, alumni)
    existing = _own_application(db, opening.id, alumni.id)
    if existing is not None:
        raise Conflict(APPLIED_WITHOUT_RESUME if existing.status == ApplicationStatus.NO_RESUME else ALREADY_APPLIED)

    resume_text = pdf_text.resume_text_from_pdf(upload.data, upload.content_type, max_mb=settings.RESUME_MAX_MB)
    application = Application(
        opening_id=opening.id,
        alumni_id=alumni.id,
        status=ApplicationStatus.PENDING,
        resume_text=resume_text,
    )
    db.add(application)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # the same alumnus applying twice at the same moment
        raise Conflict(ALREADY_APPLIED)
    db.refresh(application)
    return application


def get_my_application(db: Session, opening_id: int, alumni: User) -> MyApplicationOut:
    """Whether this alumnus applied and where scoring stands. Only ever their own application."""
    opening_service.get_opening(db, opening_id)
    application = _own_application(db, opening_id, alumni.id)
    if application is None:
        return MyApplicationOut(applied=False)
    return MyApplicationOut(
        applied=True,
        application_id=application.id,
        status=application.status,
        has_resume=application.status != ApplicationStatus.NO_RESUME,
        applied_at=application.created_at,
    )


def _stats(applications: list[Application]) -> ShortlistStats:
    def count(status: str) -> int:
        return sum(1 for application in applications if application.status == status)

    return ShortlistStats(
        total=len(applications),
        scored=count(ApplicationStatus.SCORED),
        pending=count(ApplicationStatus.PENDING),
        processing=count(ApplicationStatus.PROCESSING),
        failed=count(ApplicationStatus.FAILED),
        without_resume=count(ApplicationStatus.NO_RESUME),
    )


def _last_error(applications: list[Application]) -> str | None:
    failed = [a for a in applications if a.status == ApplicationStatus.FAILED and a.error_message]
    return max(failed, key=lambda a: a.id).error_message if failed else None


def _opening_brief(opening: Opening) -> ShortlistOpening:
    return ShortlistOpening(
        id=opening.id,
        company=opening.company,
        role=opening.role,
        shortlist_size=opening.shortlist_size,
        required_skills=list(opening.required_skills or []),
    )


def get_shortlist(db: Session, opening_id: int) -> ShortlistOut:
    opening = opening_service.get_opening(db, opening_id)
    applications = list(
        db.scalars(
            select(Application)
            .options(defer(Application.resume_text), joinedload(Application.alumni))
            .where(Application.opening_id == opening_id)
        )
    )
    result = build_shortlist(applications, size=opening.shortlist_size, min_skill_score=settings.MIN_SKILL_SCORE)
    return ShortlistOut(
        opening=_opening_brief(opening),
        stats=_stats(applications),
        min_skill_score=settings.MIN_SKILL_SCORE,
        shortlist=[ranked_candidate(a, rank) for rank, a in enumerate(result.shortlist, start=1)],
        rejected_overqualified=[shortlist_candidate(a) for a in result.rejected_overqualified],
        below_threshold_count=len(result.below_threshold),
        last_error=_last_error(applications),
    )


def queue_rescore(db: Session, opening_id: int) -> list[int]:
    """Failed and pending applications that still have their resume text, set back to "pending".

    Returns their ids, oldest first, for the background task to score.
    """
    opening_service.get_opening(db, opening_id)
    ids = list(
        db.scalars(
            select(Application.id)
            .where(
                Application.opening_id == opening_id,
                Application.status.in_(RETRYABLE),
                Application.resume_text.is_not(None),
            )
            .order_by(Application.created_at.asc(), Application.id.asc())
        )
    )
    if ids:
        db.execute(
            update(Application)
            .where(Application.id.in_(ids), Application.status == ApplicationStatus.FAILED)
            .values(status=ApplicationStatus.PENDING, error_message=None)
        )
        db.commit()
    return ids
