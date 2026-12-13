from datetime import date, datetime

from sqlalchemy import JSON, Date, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core import clock
from app.database import Base

JsonList = JSON().with_variant(JSONB(), "postgresql")


class ReferralStatus:
    ACTIVE = "active"
    CLOSED = "closed"


class Referral(Base):
    """A referral an alumnus posts. Only the CDC can see it."""

    __tablename__ = "referrals"

    id: Mapped[int] = mapped_column(primary_key=True)
    alumni_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)

    company: Mapped[str] = mapped_column(String(120), index=True)
    role: Mapped[str] = mapped_column(String(120))
    job_type: Mapped[str] = mapped_column(String(20))
    location: Mapped[str] = mapped_column(String(120))
    referral_count: Mapped[int] = mapped_column(Integer, default=1)
    apply_by: Mapped[date] = mapped_column(Date, index=True)
    branches: Mapped[list[str]] = mapped_column(JsonList, default=list)
    batches: Mapped[list[int]] = mapped_column(JsonList, default=list)
    min_cgpa: Mapped[float | None] = mapped_column(Float, nullable=True)
    jd_link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(20), default=ReferralStatus.ACTIVE, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    alumni = relationship("User", back_populates="referrals")

    @property
    def is_expired(self) -> bool:
        return self.apply_by < clock.today()