from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, LargeBinary, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Avatar(Base):
    """A profile photo, kept in the database so it survives restarts on hosts whose disk is
    wiped on every deploy (e.g. Render). Served at /uploads/avatars/<filename>, the same URL
    shape as before, so the apps need no change. One per user: a new upload replaces it.
    """

    __tablename__ = "avatars"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    # <user id>-<random>.<png|jpg|webp>: the random part changes on every upload, so caches refresh.
    filename: Mapped[str] = mapped_column(String(80), unique=True)
    content_type: Mapped[str] = mapped_column(String(40))
    data: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
