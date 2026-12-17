from datetime import datetime

from sqlalchemy import DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Role:
    CDC = "cdc"
    ALUMNI = "alumni"


class AccountStatus:
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    role: Mapped[str] = mapped_column(String(20), default=Role.ALUMNI, index=True)
    status: Mapped[str] = mapped_column(String(20), default=AccountStatus.PENDING, index=True)

    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    roll_number: Mapped[str | None] = mapped_column(String(40), unique=True, index=True, nullable=True)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    batch: Mapped[int | None] = mapped_column(Integer, nullable=True)  # passing-out year
    branch: Mapped[str | None] = mapped_column(String(20), nullable=True)
    company: Mapped[str | None] = mapped_column(String(120), nullable=True)
    designation: Mapped[str | None] = mapped_column(String(120), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(255), nullable=True)

    password_hash: Mapped[str] = mapped_column(String(255))
    # A password change signs out every other device: sign-ins (tokens) older than this are refused,
    # except the one the change was made from, identified by the SHA-256 of its token.
    password_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    password_change_token: Mapped[str | None] = mapped_column(String(64), nullable=True)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    referrals = relationship("Referral", back_populates="alumni", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="alumni", cascade="all, delete-orphan")
    # Loaded only when used, so reading a user never pulls the photo bytes.
    avatar = relationship("Avatar", uselist=False, cascade="all, delete-orphan", lazy="select")

    @property
    def is_cdc(self) -> bool:
        return self.role == Role.CDC

    @property
    def is_verified(self) -> bool:
        return self.status == AccountStatus.VERIFIED