from sqlalchemy import and_, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core import clock
from app.core.errors import BadRequest, Conflict, NotFound
from app.models import Application, Opening, OpeningStatus, User
from app.schemas import OpeningCreate, OpeningOut, OpeningUpdate
from app.utils.csv_export import safe_cell, to_csv
from app.utils.serializers import opening_out
from app.utils.text import slugify

NULLABLE_FIELDS = {"interview_date", "description"}
CSV_HEADER = ["Name", "Batch", "Branch", "Phone", "Email", "Company", "Designation", "Applied at"]


def get_opening(db: Session, opening_id: int) -> Opening:
    opening = db.get(Opening, opening_id)
    if opening is None:
        raise NotFound("Opening not found.")
    return opening


def _extra_column(user: User):
    """Per-user computed column, loaded in the same query as the openings.

    CDC: number of applicants. Alumni: whether they applied.
    """
    if user.is_cdc:
        return (
            select(func.count(Application.id))
            .where(Application.opening_id == Opening.id)
            .correlate(Opening)
            .scalar_subquery()
        )
    return exists().where(Application.opening_id == Opening.id, Application.alumni_id == user.id)


def _out(opening: Opening, extra, user: User) -> OpeningOut:
    if user.is_cdc:
        return opening_out(opening, applicant_count=extra or 0)
    return opening_out(opening, has_applied=bool(extra), is_eligible=opening.accepts_batch(user.batch))


def create_opening(db: Session, cdc: User, data: OpeningCreate) -> Opening:
    opening = Opening(created_by=cdc.id, status=OpeningStatus.OPEN, **data.model_dump())
    db.add(opening)
    db.commit()
    db.refresh(opening)
    return opening


def list_openings(db: Session, user: User, *, status: str | None = None) -> list[OpeningOut]:
    extra = _extra_column(user)
    query = select(Opening, extra).order_by(Opening.created_at.desc(), Opening.id.desc())

    if user.is_cdc:
        if status in (OpeningStatus.OPEN, OpeningStatus.CLOSED):
            query = query.where(Opening.status == status)
    else:
        # Alumni see open, unexpired openings plus anything they already applied to.
        query = query.where(
            or_(extra, and_(Opening.status == OpeningStatus.OPEN, Opening.apply_by >= clock.today()))
        )

    return [_out(opening, value, user) for opening, value in db.execute(query).all()]


def get_opening_for_user(db: Session, opening_id: int, user: User) -> OpeningOut:
    row = db.execute(select(Opening, _extra_column(user)).where(Opening.id == opening_id)).first()
    if row is None:
        raise NotFound("Opening not found.")
    return _out(row[0], row[1], user)


def update_opening(db: Session, opening_id: int, data: OpeningUpdate) -> Opening:
    opening = get_opening(db, opening_id)
    changes = data.model_dump(exclude_unset=True)
    saved = {"apply_by": opening.apply_by, "interview_date": opening.interview_date}
    for field, value in changes.items():
        if value is None and field not in NULLABLE_FIELDS:
            raise BadRequest(f"{field.replace('_', ' ').capitalize()} can't be empty.")
        setattr(opening, field, value)
    if opening.batch_from > opening.batch_to:
        raise BadRequest("'From' batch must be before or equal to 'to' batch.")
    # The create rules for dates, checked only when a date really changes, so closing or
    # reopening an older opening never fails on the dates it already has.
    apply_by_changed = opening.apply_by != saved["apply_by"]
    dates_changed = apply_by_changed or opening.interview_date != saved["interview_date"]
    if apply_by_changed and opening.apply_by < clock.today():
        raise BadRequest("Apply-by date can't be in the past.")
    if dates_changed and opening.interview_date and opening.interview_date < opening.apply_by:
        raise BadRequest("Interview date must be on or after the apply-by date.")
    db.commit()
    db.refresh(opening)
    return opening


def delete_opening(db: Session, opening_id: int) -> None:
    db.delete(get_opening(db, opening_id))
    db.commit()


def check_can_apply(opening: Opening, alumni: User) -> None:
    """The rules for applying, with or without a resume."""
    if opening.status != OpeningStatus.OPEN:
        raise BadRequest("This opening is closed.")
    if opening.is_expired:
        raise BadRequest("The last date to apply has passed.")
    if not opening.accepts_batch(alumni.batch):
        raise BadRequest(f"This opening is only for the {opening.batch_from}–{opening.batch_to} batch.")
    if not alumni.phone:
        raise BadRequest("Add your phone number in your profile so the CDC can contact you.")


def apply(db: Session, opening_id: int, alumni: User) -> Application:
    """One-tap apply, without a resume (the AI shortlist only scores resume applications)."""
    opening = get_opening(db, opening_id)
    check_can_apply(opening, alumni)

    application = Application(opening_id=opening.id, alumni_id=alumni.id)
    db.add(application)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Conflict("You've already applied to this opening.")
    db.refresh(application)
    return application


def withdraw(db: Session, opening_id: int, alumni: User) -> None:
    application = db.scalar(
        select(Application).where(Application.opening_id == opening_id, Application.alumni_id == alumni.id)
    )
    if application is None:
        raise NotFound("You haven't applied to this opening.")
    db.delete(application)
    db.commit()


def list_applicants(db: Session, opening_id: int) -> tuple[Opening, list[Application]]:
    opening = get_opening(db, opening_id)
    applications = list(
        db.scalars(
            select(Application)
            .options(joinedload(Application.alumni))
            .where(Application.opening_id == opening_id)
            .order_by(Application.created_at.asc(), Application.id.asc())
        )
    )
    return opening, applications


def export_applicants_csv(db: Session, opening_id: int) -> tuple[str, str]:
    """The applicants as CSV text (no BOM) and a file name for the download."""
    opening, applications = list_applicants(db, opening_id)
    rows = (
        [
            safe_cell(a.alumni.name),
            a.alumni.batch or "",
            a.alumni.branch or "",
            # "+91 ..." starts with "+", which spreadsheets read as a formula.
            safe_cell(a.alumni.phone),
            safe_cell(a.alumni.email),
            safe_cell(a.alumni.company),
            safe_cell(a.alumni.designation),
            clock.local_time(a.created_at).strftime("%Y-%m-%d %H:%M") if a.created_at else "",  # college time
        ]
        for a in applications
    )
    filename = f"applicants-{slugify(f'{opening.company}-{opening.role}', fallback=str(opening.id))}.csv"
    return to_csv(CSV_HEADER, rows), filename
