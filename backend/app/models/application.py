from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.referral import JsonList


class ApplicationStatus:
    """AI scoring of the resume: pending -> processing -> scored | failed.

    NO_RESUME: applied with one tap (POST /openings/{id}/apply), so there is nothing to score.
    """

    NO_RESUME = "no_resume"
    PENDING = "pending"
    PROCESSING = "processing"
    SCORED = "scored"
    FAILED = "failed"


class Application(Base):
    """An alumnus applying to a CDC opening. The CDC contacts them directly."""

    __tablename__ = "applications"
    __table_args__ = (
        UniqueConstraint("opening_id", "alumni_id", name="uq_application_opening_alumni"),
        Index("ix_applications_opening_status", "opening_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    opening_id: Mapped[int] = mapped_column(ForeignKey("openings.id", ondelete="CASCADE"), index=True)
    alumni_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    status: Mapped[str] = mapped_column(
        String(20), default=ApplicationStatus.NO_RESUME, server_default=ApplicationStatus.NO_RESUME
    )
    # The resume's text, kept only until it is scored and then set to NULL. The PDF itself is never stored.
    resume_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    processing_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # The AI evaluation. final_score is computed by the server from the two scores, never by the model.
    skill_match_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    experience_relevance_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    final_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    matched_skills: Mapped[list[str] | None] = mapped_column(JsonList, nullable=True)
    missing_skills: Mapped[list[str] | None] = mapped_column(JsonList, nullable=True)
    current_company: Mapped[str | None] = mapped_column(String(120), nullable=True)
    company_comparison: Mapped[str | None] = mapped_column(String(20), nullable=True)
    reason: Mapped[str | None] = mapped_column(String(500), nullable=True)

    opening = relationship("Opening", back_populates="applications")
    alumni = relationship("User", back_populates="applications")
