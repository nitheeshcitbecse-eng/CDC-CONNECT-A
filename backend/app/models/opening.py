from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core import clock
from app.database import Base


class OpeningType:
    HIRING_DRIVE = "hiring_drive"
    INTERVIEW = "interview"
    INTERNSHIP = "internship"


class OpeningStatus:
    OPEN = "open"
    CLOSED = "closed"


class Opening(Base):
    """A hiring drive / interview / internship the CDC posts for alumni."""

    __tablename__ = "openings"

    id: Mapped[int] = mapped_column(primary_key=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    type: Mapped[str] = mapped_column(String(20), index=True)
    company: Mapped[str] = mapped_column(String(120), index=True)
    role: Mapped[str] = mapped_column(String(120))
    interview_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    apply_by: Mapped[date] = mapped_column(Date, index=True)
    location: Mapped[str] = mapped_column(String(120))
    batch_from: Mapped[int] = mapped_column(Integer)
    batch_to: Mapped[int] = mapped_column(Integer)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(20), default=OpeningStatus.OPEN, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    applications = relationship("Application", back_populates="opening", cascade="all, delete-orphan")

    @property
    def is_expired(self) -> bool:
        return self.apply_by < clock.today()

    def accepts_batch(self, batch: int | None) -> bool:
        return batch is not None and self.batch_from <= batch <= self.batch_to