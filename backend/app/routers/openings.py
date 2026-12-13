from typing import Literal

from fastapi import APIRouter, Query, Response, status

from app.deps import CdcUser, CurrentUser, DbSession, VerifiedAlumni
from app.schemas import ApplicantOut, OpeningCreate, OpeningOut, OpeningUpdate
from app.services import opening_service
from app.utils.csv_export import BOM
from app.utils.serializers import applicant_out, opening_out

router = APIRouter(prefix="/openings", tags=["openings"])


@router.get("", response_model=list[OpeningOut])
def list_openings(
    user: CurrentUser,
    db: DbSession,
    status_filter: Literal["open", "closed"] | None = Query(None, alias="status"),
):
    return opening_service.list_openings(db, user, status=status_filter)


@router.post("", response_model=OpeningOut, status_code=status.HTTP_201_CREATED)
def create_opening(data: OpeningCreate, cdc: CdcUser, db: DbSession):
    return opening_out(opening_service.create_opening(db, cdc, data), applicant_count=0)


@router.get("/{opening_id}", response_model=OpeningOut)
def get_opening(opening_id: int, user: CurrentUser, db: DbSession):
    return opening_service.get_opening_for_user(db, opening_id, user)


@router.patch("/{opening_id}", response_model=OpeningOut)
def update_opening(opening_id: int, data: OpeningUpdate, cdc: CdcUser, db: DbSession):
    opening = opening_service.update_opening(db, opening_id, data)
    return opening_service.get_opening_for_user(db, opening.id, cdc)


@router.delete("/{opening_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_opening(opening_id: int, _: CdcUser, db: DbSession):
    opening_service.delete_opening(db, opening_id)


@router.post("/{opening_id}/apply", response_model=OpeningOut, status_code=status.HTTP_201_CREATED)
def apply(opening_id: int, alumni: VerifiedAlumni, db: DbSession):
    """Apply to a CDC opening. Your name, phone and email are shared with the CDC."""
    opening_service.apply(db, opening_id, alumni)
    return opening_service.get_opening_for_user(db, opening_id, alumni)


@router.delete("/{opening_id}/apply", response_model=OpeningOut)
def withdraw(opening_id: int, alumni: VerifiedAlumni, db: DbSession):
    opening_service.withdraw(db, opening_id, alumni)
    return opening_service.get_opening_for_user(db, opening_id, alumni)


@router.get("/{opening_id}/applicants", response_model=list[ApplicantOut])
def applicants(opening_id: int, _: CdcUser, db: DbSession):
    _, applications = opening_service.list_applicants(db, opening_id)
    return [applicant_out(a) for a in applications]


@router.get("/{opening_id}/applicants/export")
def export_applicants(opening_id: int, _: CdcUser, db: DbSession):
    content, filename = opening_service.export_applicants_csv(db, opening_id)
    return Response(
        content=BOM + content,  # so Excel opens it as UTF-8
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )