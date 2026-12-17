"""Background scoring of resumes, and recovery of scoring that a restart cut off.

The tasks run after the response is sent (FastAPI BackgroundTasks, in a worker thread, so the
blocking OpenAI client never runs on the event loop). Each one opens its own database session:
the request's session is closed by then.

Status machine: pending -> processing -> scored | failed. Moving to "processing" is a conditional
UPDATE, so one application is never scored twice at once (e.g. Retry pressed twice).
"""

import logging
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.core.llm import LlmNotConfigured
from app.database import SessionLocal
from app.models import Application, ApplicationStatus
from app.schemas import ResumeEvaluation
from app.services.resume_evaluator import EvaluationFailed, OpeningBrief, evaluate_resume
from app.services.shortlist import final_score

log = logging.getLogger(__name__)

# A server restart kills in-flight tasks; anything stuck longer than this is marked failed on startup.
STALE_AFTER = timedelta(minutes=10)
ERROR_MAX_LENGTH = 500
UNEXPECTED_FAILURE = "Scoring failed unexpectedly. Retry to score it again."
INTERRUPTED = "Scoring was interrupted because the server restarted. Retry to score it again."
NEVER_STARTED = "Scoring didn't start because the server restarted. Retry to score it again."


@dataclass(frozen=True)
class _ScoringJob:
    opening: OpeningBrief
    resume_text: str
    profile_company: str | None


def score_applications(application_ids: Iterable[int]) -> None:
    """One after another, so retrying many resumes doesn't burst the provider's rate limit."""
    for application_id in application_ids:
        score_application(application_id)


def score_application(application_id: int) -> None:
    """Score one application's resume. Never raises: a failure is stored on the application."""
    with SessionLocal() as db:
        try:
            _score(db, application_id)
        except Exception as error:
            # Only the type: a database error message can quote the values it was writing.
            log.error("Scoring application %s failed unexpectedly (%s)", application_id, type(error).__name__)
            db.rollback()
            try:
                _mark_failed(db, application_id, UNEXPECTED_FAILURE)
            except Exception as mark_error:  # e.g. the database is down; startup recovery handles it
                log.error("Couldn't mark application %s as failed (%s)", application_id, type(mark_error).__name__)


def _score(db: Session, application_id: int) -> None:
    if not _claim(db, application_id):
        return  # already scored, being scored, withdrawn, or nothing to score
    job = _load_job(db, application_id)
    # End the read transaction: no connection is held while waiting for the AI.
    db.commit()
    if job is None:
        return
    try:
        evaluation = evaluate_resume(job.opening, job.resume_text, profile_company=job.profile_company)
    except (EvaluationFailed, LlmNotConfigured) as error:
        log.warning("Scoring application %s failed: %s", application_id, error)
        _mark_failed(db, application_id, str(error))
        return
    _save_evaluation(db, application_id, evaluation)
    log.info("Scored application %s", application_id)


def _claim(db: Session, application_id: int) -> bool:
    result = db.execute(
        update(Application)
        .where(
            Application.id == application_id,
            Application.status.in_((ApplicationStatus.PENDING, ApplicationStatus.FAILED)),
            Application.resume_text.is_not(None),
        )
        .values(status=ApplicationStatus.PROCESSING, processing_started_at=datetime.now(UTC), error_message=None)
    )
    db.commit()
    return result.rowcount == 1


def _load_job(db: Session, application_id: int) -> _ScoringJob | None:
    application = db.scalar(
        select(Application)
        .options(joinedload(Application.opening), joinedload(Application.alumni))
        .where(Application.id == application_id)
    )
    if application is None or application.resume_text is None:
        return None
    opening = application.opening
    return _ScoringJob(
        opening=OpeningBrief(
            role=opening.role,
            company=opening.company,
            required_skills=tuple(opening.required_skills or ()),
            description=opening.description,
        ),
        resume_text=application.resume_text,
        profile_company=application.alumni.company,
    )


def _save_evaluation(db: Session, application_id: int, evaluation: ResumeEvaluation) -> None:
    """Store the result and drop the resume text: only the evaluation is kept."""
    db.execute(
        update(Application)
        .where(Application.id == application_id, Application.status == ApplicationStatus.PROCESSING)
        .values(
            status=ApplicationStatus.SCORED,
            skill_match_score=evaluation.skill_match_score,
            experience_relevance_score=evaluation.experience_relevance_score,
            final_score=final_score(evaluation.skill_match_score, evaluation.experience_relevance_score),
            matched_skills=evaluation.matched_skills,
            missing_skills=evaluation.missing_skills,
            current_company=evaluation.current_company,
            company_comparison=evaluation.company_comparison,
            reason=evaluation.reason,
            resume_text=None,
            error_message=None,
            processing_started_at=None,
        )
    )
    db.commit()


def _mark_failed(db: Session, application_id: int, message: str) -> None:
    """Keep the resume text, so the CDC can retry."""
    db.execute(
        update(Application)
        .where(Application.id == application_id, Application.status == ApplicationStatus.PROCESSING)
        .values(status=ApplicationStatus.FAILED, error_message=message[:ERROR_MAX_LENGTH], processing_started_at=None)
    )
    db.commit()


def recover_interrupted_scoring(db: Session, *, now: datetime | None = None) -> int:
    """Startup: mark scoring the last run left unfinished (processing or never started) as failed.

    Returns how many applications were marked. Only ones older than STALE_AFTER, so a task another
    worker process is running right now is left alone.
    """
    cutoff = (now or datetime.now(UTC)) - STALE_AFTER
    stuck = db.execute(
        update(Application)
        .where(Application.status == ApplicationStatus.PROCESSING, Application.processing_started_at < cutoff)
        .values(status=ApplicationStatus.FAILED, error_message=INTERRUPTED, processing_started_at=None)
    )
    never_started = db.execute(
        update(Application)
        .where(Application.status == ApplicationStatus.PENDING, Application.created_at < cutoff)
        .values(status=ApplicationStatus.FAILED, error_message=NEVER_STARTED)
    )
    db.commit()
    return stuck.rowcount + never_started.rowcount
