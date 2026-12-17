import hashlib
import os
import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.core import rate_limit
from app.core.errors import BadRequest, Conflict, Forbidden, Unauthorized
from app.core.rate_limit import limiter
from app.core.security import create_access_token, hash_password, password_stamp, verify_password
from app.models import AccountStatus, Avatar, Role, User
from app.schemas import PasswordChange, ProfileUpdate, RegisterIn, TokenOut
from app.services import invite_service
from app.utils.images import image_extension
from app.utils.serializers import user_out
from app.utils.upload import InMemoryFile

AVATAR_URL_PREFIX = "/uploads/avatars/"
IMAGE_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}


def token_fingerprint(token: str) -> str:
    """What is stored to recognise a sign-in (never the token itself)."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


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


def authenticate(db: Session, identifier: str, password: str, ip: str | None = None) -> User:
    """Sign in with an email (any case) or a roll number. Repeated wrong passwords are refused for a while."""
    identifier = identifier.strip()
    keys = {
        rate_limit.account_key(identifier): rate_limit.MAX_FAILURES_PER_ACCOUNT,
        rate_limit.ip_key(ip): rate_limit.MAX_FAILURES_PER_IP,
    }
    limiter.check(keys, rate_limit.SIGN_IN_BLOCKED)
    # An email always has "@" and a roll number never does, so one can't shadow the other.
    if "@" in identifier:
        query = select(User).where(func.lower(User.email) == identifier.lower())
    else:
        query = select(User).where(User.roll_number == identifier.upper())
    user = db.scalar(query)
    if user is None or not verify_password(password, user.password_hash):
        limiter.fail(*keys)
        raise Unauthorized("Incorrect email/roll number or password.", code="invalid_credentials")
    limiter.clear(rate_limit.account_key(identifier))
    if user.status == AccountStatus.REJECTED:
        raise Forbidden("Your account was not approved by the CDC.", code="account_rejected")

    user.last_login_at = datetime.now(UTC)
    db.commit()
    return user


def issue_token(user: User) -> TokenOut:
    token = create_access_token(user.id, user.role, user.password_hash)
    return TokenOut(access_token=token, user=user_out(user))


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


def change_password(db: Session, user: User, data: PasswordChange, token: str) -> None:
    """Change the password and sign out every other device. `token` is this device's sign-in, which stays valid."""
    key = rate_limit.user_key(user.id)
    limiter.check({key: rate_limit.MAX_FAILURES_PER_ACCOUNT}, rate_limit.PASSWORD_CHANGE_BLOCKED)
    if not verify_password(data.current_password, user.password_hash):
        limiter.fail(key)
        raise BadRequest("Current password is incorrect.")
    if data.current_password == data.new_password:
        raise BadRequest("New password must be different from the current one.")
    user.password_hash = hash_password(data.new_password)
    user.password_changed_at = datetime.now(UTC)
    user.password_change_token = token_fingerprint(token)
    db.commit()
    limiter.clear(key)


def token_still_valid(user: User, token: str, payload: dict) -> bool:
    """False for a sign-in made before the last password change, other than the device that changed it."""
    if user.password_change_token is not None and user.password_change_token == token_fingerprint(token):
        return True
    stamp = payload.get("pwd")
    if stamp is not None:
        return stamp == password_stamp(user.password_hash)
    # Tokens issued before sign-ins carried a stamp: judge them by when they were issued.
    changed = user.password_changed_at
    if changed is None:
        return True
    if changed.tzinfo is None:  # SQLite returns naive datetimes (stored as UTC)
        changed = changed.replace(tzinfo=UTC)
    issued_at = payload.get("iat")
    return isinstance(issued_at, int | float) and issued_at > changed.timestamp()


def save_avatar(db: Session, user: User, upload: InMemoryFile) -> User:
    """Store the photo in the database, so it survives a redeploy (Render's disk is wiped on every restart)."""
    content = upload.data
    # The bytes decide the type: a renamed or mislabelled file is refused.
    extension = image_extension(content)
    if extension is None:
        raise BadRequest("Upload a PNG, JPG or WebP image.")

    # A new file name each time, so phones and browsers don't keep showing the cached old photo.
    filename = f"{user.id}-{uuid.uuid4().hex[:10]}{extension}"
    old_url = user.avatar_url
    avatar = db.get(Avatar, user.id)
    if avatar is None:
        avatar = Avatar(user_id=user.id)
        db.add(avatar)
    avatar.filename = filename
    avatar.content_type = IMAGE_TYPES[extension]
    avatar.data = content
    user.avatar_url = AVATAR_URL_PREFIX + filename
    db.commit()
    db.refresh(user)
    _remove_old_avatar(old_url)  # a photo saved on disk by an older version
    return user


def avatar_file(db: Session, filename: str) -> tuple[bytes, str] | None:
    """The bytes and media type of a profile photo, or None. Photos saved on disk before are still served."""
    avatar = db.scalar(select(Avatar).where(Avatar.filename == filename))
    if avatar is not None:
        return avatar.data, avatar.content_type
    if os.path.basename(filename) != filename or filename.startswith("."):
        return None
    extension = os.path.splitext(filename)[1].lower()
    extension = ".jpg" if extension == ".jpeg" else extension
    if extension not in IMAGE_TYPES:
        return None
    path = os.path.join(settings.UPLOAD_DIR, "avatars", filename)
    try:
        with open(path, "rb") as legacy:
            return legacy.read(), IMAGE_TYPES[extension]
    except OSError:
        return None


def _remove_old_avatar(url: str | None) -> None:
    if not url or not url.startswith(AVATAR_URL_PREFIX):
        return
    path = os.path.join(settings.UPLOAD_DIR, "avatars", os.path.basename(url))
    try:
        os.remove(path)
    except OSError:
        pass
