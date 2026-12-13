from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Application(Base):
    """An alumnus applying to a CDC opening. The CDC contacts them directly."""

    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("opening_id", "alumni_id", name="uq_application_opening_alumni"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    opening_id: Mapped[int] = mapped_column(ForeignKey("openings.id", ondelete="CASCADE"), index=True)
    alumni_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    opening = relationship("Opening", back_populates="applications")
    alumni = relationship("User", back_populates="applications")