from typing import Literal

from fastapi import APIRouter, Query, Response, status

from app.deps import AlumniUser, CdcUser, CurrentUser, DbSession, VerifiedAlumni
from app.schemas import ReferralCreate, ReferralOut, ReferralUpdate
from app.services import referral_service
from app.utils.serializers import referral_out

router = APIRouter(prefix="/referrals", tags=["referrals"])


@router.post("", response_model=ReferralOut, status_code=status.HTTP_201_CREATED)
def create_referral(data: ReferralCreate, alumni: VerifiedAlumni, db: DbSession):
    """Alumni post a referral. It is visible to the CDC only, never to students."""
    return referral_out(referral_service.create_referral(db, alumni, data), include_alumni=False)


@router.get("/mine", response_model=list[ReferralOut])
def my_referrals(alumni: AlumniUser, db: DbSession):
    return [referral_out(r, include_alumni=False) for r in referral_service.list_my_referrals(db, alumni)]


@router.get("", response_model=list[ReferralOut])
def list_referrals(
    _: CdcUser,
    db: DbSession,
    response: Response,
    q: str | None = Query(None, max_length=100),
    status_filter: Literal["active", "closed", "expired"] | None = Query(None, alias="status"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    items, total = referral_service.list_referrals_for_cdc(db, q=q, status=status_filter, limit=limit, offset=offset)
    response.headers["X-Total-Count"] = str(total)
    return [referral_out(r) for r in items]


@router.get("/{referral_id}", response_model=ReferralOut)
def get_referral(referral_id: int, user: CurrentUser, db: DbSession):
    referral = referral_service.get_referral_for_user(db, referral_id, user)
    return referral_out(referral, include_alumni=user.is_cdc)


@router.patch("/{referral_id}", response_model=ReferralOut)
def update_referral(referral_id: int, data: ReferralUpdate, alumni: AlumniUser, db: DbSession):
    return referral_out(referral_service.update_referral(db, referral_id, alumni, data), include_alumni=False)


@router.delete("/{referral_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_referral(referral_id: int, alumni: AlumniUser, db: DbSession):
    referral_service.delete_referral(db, referral_id, alumni)