"""Applying to a CDC opening with a resume, and the CDC's AI shortlist for it."""

from fastapi import APIRouter, BackgroundTasks, Request, status
from fastapi.concurrency import run_in_threadpool

from app.deps import AlumniUser, CdcUser, DbSession, VerifiedAlumni
from app.schemas import ApplicationCreated, MyApplicationOut, RescoreOut, ShortlistOut
from app.services import application_service, resume_scoring
from app.services.application_service import RESUME_FIELD

router = APIRouter(prefix="/openings", tags=["applications"])

# The body is read by hand (into memory, never to disk), so /docs needs to be told about the form.
RESUME_UPLOAD_DOC = {
    "requestBody": {
        "required": True,
        "content": {
            "multipart/form-data": {
                "schema": {
                    "type": "object",
                    "required": [RESUME_FIELD],
                    "properties": {RESUME_FIELD: {"type": "string", "format": "binary"}},
                }
            }
        },
    }
}


@router.post(
    "/{opening_id}/applications",
    response_model=ApplicationCreated,
    status_code=status.HTTP_201_CREATED,
    openapi_extra=RESUME_UPLOAD_DOC,
)
async def apply_with_resume(
    opening_id: int, request: Request, alumni: VerifiedAlumni, db: DbSession, background: BackgroundTasks
):
    """Apply with a PDF resume (form field "resume"). The AI scores it in the background for the CDC."""
    upload = await application_service.read_resume_upload(request)
    # PDF parsing and the database are blocking work: keep them off the event loop.
    application = await run_in_threadpool(application_service.submit_application, db, opening_id, alumni, upload)
    background.add_task(resume_scoring.score_application, application.id)
    return ApplicationCreated(application_id=application.id, status=application.status)


@router.get("/{opening_id}/applications/me", response_model=MyApplicationOut)
def my_application(opening_id: int, alumni: AlumniUser, db: DbSession):
    """Whether you applied and the status of the review. Scores are for the CDC only."""
    return application_service.get_my_application(db, opening_id, alumni)


@router.get("/{opening_id}/shortlist", response_model=ShortlistOut)
def shortlist(opening_id: int, _: CdcUser, db: DbSession):
    """The top applicants by AI score, those rejected as overqualified, and scoring progress."""
    return application_service.get_shortlist(db, opening_id)


@router.post("/{opening_id}/shortlist/rescore", response_model=RescoreOut, status_code=status.HTTP_202_ACCEPTED)
def rescore(opening_id: int, _: CdcUser, db: DbSession, background: BackgroundTasks):
    """Score failed (and stuck pending) applications again, if their resume text is still there."""
    application_ids = application_service.queue_rescore(db, opening_id)
    if application_ids:
        background.add_task(resume_scoring.score_applications, application_ids)
    return RescoreOut(queued=len(application_ids))
