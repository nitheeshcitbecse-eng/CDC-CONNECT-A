import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.config import settings


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def password_stamp(password_hash: str) -> str:
    """A short keyed fingerprint of the password hash. It changes whenever the password does,
    and reveals nothing about the password (it is keyed with JWT_SECRET)."""
    digest = hmac.new(settings.JWT_SECRET.encode("utf-8"), password_hash.encode("utf-8"), hashlib.sha256)
    return digest.hexdigest()[:16]


def create_access_token(user_id: int, role: str, password_hash: str | None = None) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=settings.JWT_EXPIRE_MINUTES),
        # Two sign-ins in the same second still get different tokens, so each device is told apart.
        "jti": secrets.token_hex(8),
    }
    if password_hash is not None:
        # A password change makes every token carrying the old stamp invalid.
        payload["pwd"] = password_stamp(password_hash)
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Raises jwt.PyJWTError (or a subclass) when the token is invalid or expired."""
    return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
