from fastapi import APIRouter, Request, status

from app.deps import CurrentUser, DbSession
from app.schemas import LoginIn, RegisterIn, TokenOut, UserOut
from app.services import auth_service
from app.utils.serializers import user_out

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, db: DbSession):
    """Alumni self-registration. The account stays pending until the CDC verifies it."""
    user = auth_service.register_alumni(db, data)
    return auth_service.issue_token(user)


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, request: Request, db: DbSession):
    ip = request.client.host if request.client else None
    user = auth_service.authenticate(db, data.identifier, data.password, ip)
    return auth_service.issue_token(user)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user_out(user)