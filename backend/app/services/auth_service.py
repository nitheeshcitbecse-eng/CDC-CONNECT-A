import os
import uuid
from datetime import UTC, datetime

from fastapi import UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.core.errors import BadRequest, Conflict, Forbidden, Unauthorized
from app.core.security import create_access_token, hash_password, verify_password
from app.models import AccountStatus, Role, User
from app.schemas import PasswordChange, ProfileUpdate, RegisterIn, TokenOut
from app.services import invite_service
from app.utils.images import image_extension
from app.utils.serializers import user_out

AVATAR_URL_PREFIX = "/uploads/avatars/"


def _email_taken(db: Session, email: str, exclude_id: int | None = None) -> bool:
    query = select(User.id).where(func.lower(User.email) == email.lower())
    if exclude_id is not None:
        query = query.where(User.id != exclude_id)
    return db.scalar(query) is not None


def register_alumni(db: Session, data: RegisterIn) -> User:
    # Joining through the CDC's invite link verifies the account straight away.
    invited = data.invite_token is not None
    if invited and not invite_service.is_valid(db, data.invite_token):
        raise BadRequest(
            "This invite link is no longer valid. Ask the CDC for a new link, or register normally.",
            code="invalid_invite",
        )
    if _email_taken(db, data.email):
        raise Conflict("An account with this email already exists.")
    if db.scalar(select(User.id).where(User.roll_number == data.roll_number)):
        raise Conflict("An account with this roll number already exists.")

    user = User(
        role=Role.ALUMNI,
        status=AccountStatus.VERIFIED if invited else AccountStatus.PENDING,
        name=data.name,
        email=data.email,
        roll_number=data.roll_number,
        phone=data.phone,
        batch=data.batch,
        branch=data.branch,
        company=data.company,
        designation=data.designation,
        password_hash=hash_password(data.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        # Two sign-ups with the same email or roll number at the same moment.
        db.rollback()
        raise Conflict("An account with this email or roll number already exists.")
    db.refresh(user)
    return user


def authenticate(db: Session, identifier: str, password: str) -> User:
    """Sign in with an email (any case) or a roll number."""
    identifier = identifier.strip()
    user = db.scalar(
        select(User).where(
            or_(func.lower(User.email) == identifier.lower(), User.roll_number == identifier.upper())
        )
    )
    if user is None or not verify_password(password, user.password_hash):
        raise Unauthorized("Incorrect email/roll number or password.", code="invalid_credentials")
    if user.status == AccountStatus.REJECTED:
        raise Forbidden("Your account was not approved by the CDC.", code="account_rejected")

    user.last_login_at = datetime.now(UTC)
    db.commit()
    return user


def issue_token(user: User) -> TokenOut:
    return TokenOut(access_token=create_access_token(user.id, user.role), user=user_out(user))


def update_profile(db: Session, user: User, data: ProfileUpdate) -> User:
    changes = data.model_dump(exclude_unset=True)
    if user.is_cdc:
        # The CDC account only manages its display name, email and phone.
        changes = {k: v for k, v in changes.items() if k in {"name", "email", "phone"}}
    # Alumni must keep phone, batch and branch: the CDC uses them to check eligibility and call.
    required = ("name", "email") if user.is_cdc else ("name", "email", "phone", "batch", "branch")
    for field in required:
        if field in changes and changes[field] is None:
            raise BadRequest(f"{field.capitalize()} can't be empty.")
    if "email" in changes and _email_taken(db, changes["email"], exclude_id=user.id):
        raise Conflict("Another account already uses this email.")
    for field, value in changes.items():
        setattr(user, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Conflict("Another account already uses this email.")
    db.refresh(user)
    return user


def change_password(db: Session, user: User, data: PasswordChange) -> None:
    if not verify_password(data.current_password, user.password_hash):
        raise BadRequest("Current password is incorrect.")
    if data.current_password == data.new_password:
        raise BadRequest("New password must be different from the current one.")
    user.password_hash = hash_password(data.new_password)
    db.commit()


async def save_avatar(db: Session, user: User, file: UploadFile) -> User:
    limit = settings.max_upload_bytes
    content = await file.read(limit + 1)  # never read more than one byte past the limit
    if len(content) > limit:
        raise BadRequest(f"Image must be under {settings.MAX_UPLOAD_MB} MB.")
    # The bytes decide the type: a renamed or mislabelled file is refused.
    extension = image_extension(content)
    if extension is None:
        raise BadRequest("Upload a PNG, JPG or WebP image.")

    folder = os.path.join(settings.UPLOAD_DIR, "avatars")
    os.makedirs(folder, exist_ok=True)
    filename = f"{user.id}-{uuid.uuid4().hex[:10]}{extension}"
    with open(os.path.join(folder, filename), "wb") as out:
        out.write(content)

    # Delete the old photo only once the new one is saved, so a failed commit
    # never leaves the profile pointing at a file that no longer exists.
    old_url = user.avatar_url
    user.avatar_url = AVATAR_URL_PREFIX + filename
    db.commit()
    db.refresh(user)
    _remove_old_avatar(old_url)
    return user


def _remove_old_avatar(url: str | None) -> None:
    if not url or not url.startswith(AVATAR_URL_PREFIX):
        return
    path = os.path.join(settings.UPLOAD_DIR, "avatars", os.path.basename(url))
    try:
        os.remove(path)
    except OSError:
        pass
