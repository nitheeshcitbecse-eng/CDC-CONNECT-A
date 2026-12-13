from typing import Literal

from fastapi import APIRouter, Query

from app.deps import CdcUser, DbSession
from app.schemas import AlumniStatusUpdate, UserOut
from app.services import alumni_service
from app.utils.serializers import user_out

router = APIRouter(prefix="/alumni", tags=["alumni"])


@router.get("", response_model=list[UserOut])
def list_alumni(
    _: CdcUser,
    db: DbSession,
    status: Literal["pending", "verified", "rejected"] | None = Query(None),
    q: str | None = Query(None, max_length=100),
):
    return [user_out(u) for u in alumni_service.list_alumni(db, status=status, q=q)]


@router.get("/counts")
def alumni_counts(_: CdcUser, db: DbSession) -> dict[str, int]:
    return alumni_service.counts_by_status(db)


@router.patch("/{alumni_id}/status", response_model=UserOut)
def set_alumni_status(alumni_id: int, data: AlumniStatusUpdate, _: CdcUser, db: DbSession):
    """Verify or reject an alumni account. Only verified alumni can post or apply."""
    return user_out(alumni_service.set_status(db, alumni_id, data.status))