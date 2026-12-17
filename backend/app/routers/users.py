from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials

from app.config import settings
from app.deps import CurrentUser, DbSession, bearer_scheme
from app.schemas import PasswordChange, ProfileUpdate, UserOut
from app.services import auth_service
from app.utils.serializers import user_out
from app.utils.upload import read_file_field

router = APIRouter(prefix="/users", tags=["users"])

AVATAR_FIELD = "file"
AVATAR_UPLOAD_DOC = {
    "requestBody": {
        "required": True,
        "content": {
            "multipart/form-data": {
                "schema": {
                    "type": "object",
                    "required": [AVATAR_FIELD],
                    "properties": {AVATAR_FIELD: {"type": "string", "format": "binary"}},
                }
            }
        },
    }
}


@router.patch("/me", response_model=UserOut)
def update_me(data: ProfileUpdate, user: CurrentUser, db: DbSession):
    return user_out(auth_service.update_profile(db, user, data))


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    data: PasswordChange,
    user: CurrentUser,
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(bearer_scheme)],
):
    """Change the password. Every other device is signed out; this one stays signed in."""
    auth_service.change_password(db, user, data, credentials.credentials)


@router.post("/me/avatar", response_model=UserOut, openapi_extra=AVATAR_UPLOAD_DOC)
async def upload_avatar(request: Request, user: CurrentUser, db: DbSession):
    """Upload a profile photo (form field "file"): PNG, JPG or WebP."""
    upload = await read_file_field(
        request,
        AVATAR_FIELD,
        max_bytes=settings.max_upload_bytes,
        too_large_message=f"Image must be under {settings.MAX_UPLOAD_MB} MB.",
    )
    user = await run_in_threadpool(auth_service.save_avatar, db, user, upload)
    return user_out(user)
