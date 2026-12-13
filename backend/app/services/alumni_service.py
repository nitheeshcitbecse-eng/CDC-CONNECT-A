from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import NotFound
from app.models import AccountStatus, Role, User
from app.utils.text import LIKE_ESCAPE, like_pattern


def list_alumni(db: Session, *, status: str | None = None, q: str | None = None) -> list[User]:
    query = select(User).where(User.role == Role.ALUMNI)
    if status:
        query = query.where(User.status == status)
    if q and q.strip():
        like = like_pattern(q.strip())
        query = query.where(
            or_(*(column.ilike(like, escape=LIKE_ESCAPE)
                  for column in (User.name, User.email, User.roll_number, User.company)))
        )
    return list(db.scalars(query.order_by(User.created_at.desc(), User.id.desc())))


def get_alumni(db: Session, alumni_id: int) -> User:
    user = db.get(User, alumni_id)
    if user is None or user.role != Role.ALUMNI:
        raise NotFound("Alumni not found.")
    return user


def set_status(db: Session, alumni_id: int, status: str) -> User:
    user = get_alumni(db, alumni_id)
    user.status = status
    db.commit()
    db.refresh(user)
    return user


def counts_by_status(db: Session) -> dict[str, int]:
    counts = {AccountStatus.PENDING: 0, AccountStatus.VERIFIED: 0, AccountStatus.REJECTED: 0}
    rows = db.execute(
        select(User.status, func.count(User.id)).where(User.role == Role.ALUMNI).group_by(User.status)
    )
    for status, count in rows:
        counts[status] = count
    return counts
