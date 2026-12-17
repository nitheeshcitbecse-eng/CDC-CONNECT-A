"""FastAPI dependencies: the database session and the signed-in user, by role."""

from typing import Annotated

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.errors import Forbidden, Unauthorized
from app.core.security import decode_access_token
from app.database import get_db
from app.models import AccountStatus, Role, User
from app.services import auth_service

bearer_scheme = HTTPBearer(auto_error=False)

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User:
    if credentials is None:
        raise Unauthorized("Please sign in to continue.")
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except jwt.ExpiredSignatureError:
        raise Unauthorized("Your session has expired. Please sign in again.", code="token_expired")
    except (jwt.PyJWTError, KeyError, ValueError):
        raise Unauthorized("Invalid session. Please sign in again.", code="invalid_token")

    user = db.get(User, user_id)
    if user is None:
        raise Unauthorized("Account not found. Please sign in again.", code="invalid_token")
    if not auth_service.token_still_valid(user, credentials.credentials, payload):
        raise Unauthorized("Your password was changed. Please sign in again.", code="invalid_token")
    if user.status == AccountStatus.REJECTED:
        # The apps sign out on this code.
        raise Forbidden("Your account was not approved by the CDC.", code="account_rejected")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_cdc(user: CurrentUser) -> User:
    if user.role != Role.CDC:
        raise Forbidden("Only the CDC can do this.")
    return user


def require_alumni(user: CurrentUser) -> User:
    if user.role != Role.ALUMNI:
        raise Forbidden("Only alumni can do this.")
    return user


def require_verified_alumni(user: Annotated[User, Depends(require_alumni)]) -> User:
    if user.status != AccountStatus.VERIFIED:
        raise Forbidden("Your account is awaiting CDC verification.", code="not_verified")
    return user


CdcUser = Annotated[User, Depends(require_cdc)]
AlumniUser = Annotated[User, Depends(require_alumni)]
VerifiedAlumni = Annotated[User, Depends(require_verified_alumni)]
