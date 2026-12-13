from fastapi import APIRouter, status

from app.deps import CdcUser, DbSession
from app.schemas import InviteCheck, InviteOut
from app.services import invite_service

router = APIRouter(prefix="/invite", tags=["invite"])


@router.get("", response_model=InviteOut | None)
def current_invite(_: CdcUser, db: DbSession):
    """The active join link, or null when there is none."""
    return invite_service.get_active(db)


@router.post("", response_model=InviteOut, status_code=status.HTTP_201_CREATED)
def new_invite(cdc: CdcUser, db: DbSession):
    """Make a new join link. The previous link stops working."""
    return invite_service.create_link(db, cdc)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def disable_invite(_: CdcUser, db: DbSession):
    """Turn the join link off. Alumni can still register normally and wait for verification."""
    invite_service.disable_link(db)


@router.get("/{token}", response_model=InviteCheck)
def check_invite(token: str, db: DbSession):
    """Public: lets the join page tell whether a link still works."""
    return InviteCheck(valid=invite_service.is_valid(db, token))
