import secrets

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import InviteLink, User


def get_active(db: Session) -> InviteLink | None:
    return db.scalar(select(InviteLink).where(InviteLink.active.is_(True)).order_by(InviteLink.id.desc()).limit(1))


def is_valid(db: Session, token: str | None) -> bool:
    if not token:
        return False
    return db.scalar(select(InviteLink.id).where(InviteLink.token == token, InviteLink.active.is_(True))) is not None


def _deactivate_all(db: Session) -> None:
    db.execute(update(InviteLink).where(InviteLink.active.is_(True)).values(active=False))


def create_link(db: Session, cdc: User) -> InviteLink:
    """A fresh link; the previous one stops working."""
    _deactivate_all(db)
    link = InviteLink(token=secrets.token_urlsafe(16), created_by=cdc.id, active=True)
    db.add(link)
    db.commit()
    db.refresh(link)
    return link


def disable_link(db: Session) -> None:
    _deactivate_all(db)
    db.commit()
