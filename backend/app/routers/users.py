from fastapi import APIRouter, File, UploadFile, status

from app.deps import CurrentUser, DbSession
from app.schemas import PasswordChange, ProfileUpdate, UserOut
from app.services import auth_service
from app.utils.serializers import user_out

router = APIRouter(prefix="/users", tags=["users"])


@router.patch("/me", response_model=UserOut)
def update_me(data: ProfileUpdate, user: CurrentUser, db: DbSession):
    return user_out(auth_service.update_profile(db, user, data))


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(data: PasswordChange, user: CurrentUser, db: DbSession):
    auth_service.change_password(db, user, data)


@router.post("/me/avatar", response_model=UserOut)
async def upload_avatar(user: CurrentUser, db: DbSession, file: UploadFile = File(...)):
    return user_out(await auth_service.save_avatar(db, user, file))