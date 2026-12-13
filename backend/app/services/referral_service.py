from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, contains_eager, joinedload

from app.core import clock
from app.core.errors import BadRequest, NotFound
from app.models import Referral, ReferralStatus, User
from app.schemas import ReferralCreate, ReferralUpdate
from app.utils.text import LIKE_ESCAPE, like_pattern

REQUIRED_FIELDS = {
    "company", "role", "job_type", "location", "referral_count", "apply_by", "branches", "batches", "status",
}


def create_referral(db: Session, alumni: User, data: ReferralCreate) -> Referral:
    referral = Referral(alumni_id=alumni.id, **data.model_dump())
    db.add(referral)
    db.commit()
    return get_referral(db, referral.id)


def get_referral(db: Session, referral_id: int) -> Referral:
    referral = db.scalar(
        select(Referral).options(joinedload(Referral.alumni)).where(Referral.id == referral_id)
    )
    if referral is None:
        raise NotFound("Referral not found.")
    return referral


def get_referral_for_user(db: Session, referral_id: int, user: User) -> Referral:
    referral = get_referral(db, referral_id)
    # Alumni only see their own referrals; to them other referrals don't exist.
    if not user.is_cdc and referral.alumni_id != user.id:
        raise NotFound("Referral not found.")
    return referral


def list_my_referrals(db: Session, alumni: User) -> list[Referral]:
    # The caller is the author, so the alumni card isn't loaded (responses leave it out).
    return list(
        db.scalars(
            select(Referral)
            .where(Referral.alumni_id == alumni.id)
            .order_by(Referral.created_at.desc(), Referral.id.desc())
        )
    )


def list_referrals_for_cdc(
    db: Session,
    *,
    q: str | None = None,
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[Referral], int]:
    query = select(Referral).join(Referral.alumni)
    today = clock.today()

    if status == "active":
        query = query.where(and_(Referral.status == ReferralStatus.ACTIVE, Referral.apply_by >= today))
    elif status == "closed":
        query = query.where(Referral.status == ReferralStatus.CLOSED)
    elif status == "expired":
        query = query.where(and_(Referral.status == ReferralStatus.ACTIVE, Referral.apply_by < today))

    if q and q.strip():
        like = like_pattern(q.strip())
        query = query.where(
            or_(
                Referral.company.ilike(like, escape=LIKE_ESCAPE),
                Referral.role.ilike(like, escape=LIKE_ESCAPE),
                Referral.location.ilike(like, escape=LIKE_ESCAPE),
                User.name.ilike(like, escape=LIKE_ESCAPE),
            )
        )

    # The page and the total in one round trip: count(*) OVER () counts every matching row.
    rows = db.execute(
        query.add_columns(func.count().over())
        .options(contains_eager(Referral.alumni))
        .order_by(Referral.created_at.desc(), Referral.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    if rows:
        return [referral for referral, _ in rows], rows[0][1]
    # Empty page: the total is 0, unless the offset just went past the last row.
    total = db.scalar(select(func.count()).select_from(query.subquery())) if offset else 0
    return [], total or 0


def update_referral(db: Session, referral_id: int, alumni: User, data: ReferralUpdate) -> Referral:
    referral = get_referral_for_user(db, referral_id, alumni)
    changes = data.model_dump(exclude_unset=True)
    saved_apply_by = referral.apply_by
    for field, value in changes.items():
        if field in REQUIRED_FIELDS and value is None:
            raise BadRequest(f"{field.replace('_', ' ').capitalize()} can't be empty.")
        setattr(referral, field, value)
    # Like on create, a new apply-by date can't be in the past. The apps send the whole
    # form, so an expired referral's unchanged date is allowed (to close it, fix a typo).
    if referral.apply_by != saved_apply_by and referral.apply_by < clock.today():
        raise BadRequest("Apply-by date can't be in the past.")
    db.commit()
    return get_referral(db, referral.id)


def delete_referral(db: Session, referral_id: int, alumni: User) -> None:
    referral = get_referral_for_user(db, referral_id, alumni)
    db.delete(referral)
    db.commit()
