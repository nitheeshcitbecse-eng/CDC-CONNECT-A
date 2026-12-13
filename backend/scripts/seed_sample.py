"""Seed a small, realistic sample set:

  * one VERIFIED alumnus
  * a couple of CDC-posted opportunities (Openings)
  * one alumni-posted opportunity (Referral) owned by that alumnus

Idempotent: safe to run many times. It looks up each row by a natural key
(email / company+role) and only inserts what is missing, so re-running will
not create duplicates.

Usage (from the backend folder):  python -m scripts.seed_sample
"""

from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import clock
from app.core.migrations import run_migrations
from app.core.security import hash_password
from app.database import SessionLocal, engine
from app.models import (
    AccountStatus,
    Opening,
    OpeningStatus,
    OpeningType,
    Referral,
    ReferralStatus,
    Role,
    User,
)
from app.services.seed_service import ensure_cdc_admin

ALUMNI_EMAIL = "arjun.r@example.com"
ALUMNI_PASSWORD = "Alumni@123"
# Distinct from every roll number in app.services.seed_service.DEMO_ROLLS, so both seeds can run on one database.
ALUMNI_ROLL = "2019CSE042"


def _get_or_create_alumnus(db: Session) -> User:
    user = db.scalar(select(User).where(func.lower(User.email) == ALUMNI_EMAIL))
    if user:
        # Make sure it is a verified alumnus even if it already existed.
        user.role = Role.ALUMNI
        user.status = AccountStatus.VERIFIED
        return user

    user = User(
        role=Role.ALUMNI,
        status=AccountStatus.VERIFIED,
        name="Arjun R",
        roll_number=ALUMNI_ROLL,
        email=ALUMNI_EMAIL,
        phone="+91 90000 00042",  # placeholder, not a real number
        batch=2022,
        branch="CSE",
        company="Nimbus Labs",
        designation="Senior SDE",
        password_hash=hash_password(ALUMNI_PASSWORD),
    )
    db.add(user)
    return user


def _ensure_opening(db: Session, cdc_id: int, **fields) -> bool:
    """Insert an Opening if one with the same company+role is not there yet."""
    exists = db.scalar(
        select(Opening).where(Opening.company == fields["company"], Opening.role == fields["role"])
    )
    if exists:
        return False
    db.add(Opening(created_by=cdc_id, **fields))
    return True


def _ensure_referral(db: Session, alumni_id: int, **fields) -> bool:
    exists = db.scalar(
        select(Referral).where(Referral.company == fields["company"], Referral.role == fields["role"])
    )
    if exists:
        return False
    db.add(Referral(alumni_id=alumni_id, **fields))
    return True


def seed_sample(db: Session) -> None:
    today = clock.today()

    cdc = ensure_cdc_admin(db)
    alumnus = _get_or_create_alumnus(db)
    db.flush()  # assign alumnus.id

    # --- CDC-posted opportunities (Openings) ---
    added_openings = 0
    added_openings += _ensure_opening(
        db, cdc.id,
        type=OpeningType.HIRING_DRIVE,
        company="Corvex Systems",
        role="Backend Intern",
        interview_date=today + timedelta(days=8),
        apply_by=today + timedelta(days=4),
        location="On campus",
        batch_from=2022,
        batch_to=2025,
        status=OpeningStatus.OPEN,
        description=(
            "6-month backend internship with a pre-placement offer. "
            "Rounds: coding test and one technical interview. "
            "Bring your resume and college ID."
        ),
    )
    added_openings += _ensure_opening(
        db, cdc.id,
        type=OpeningType.INTERVIEW,
        company="Tranquil Pay",
        role="Data Analyst",
        interview_date=today + timedelta(days=11),
        apply_by=today + timedelta(days=7),
        location="Online",
        batch_from=2023,
        batch_to=2025,
        status=OpeningStatus.OPEN,
        description="Off-campus interview. SQL, statistics basics and a case-study round.",
    )

    # --- Alumni-posted opportunity (Referral) ---
    added_referral = _ensure_referral(
        db, alumnus.id,
        company="Nimbus Labs",
        role="SDE 1",
        job_type="full_time",
        location="Bengaluru",
        referral_count=3,
        apply_by=today + timedelta(days=15),
        branches=["CSE", "IT", "AI & DS"],
        batches=[2026, 2027],
        min_cgpa=7.5,
        jd_link="https://careers.example.com/nimbus/sde-1",
        notes=(
            "Strong DSA and one solid backend project. "
            "Rounds: online test, 2 technical, 1 HR. Send resumes as PDF."
        ),
        status=ReferralStatus.ACTIVE,
    )

    db.commit()

    print("Sample seed complete:")
    print(f"  Alumnus : {alumnus.name} <{alumnus.email}>  (verified)  password: {ALUMNI_PASSWORD}")
    print(f"  CDC openings added this run : {added_openings}")
    print(f"  Alumni referral added       : {'1' if added_referral else '0 (already present)'}")


def main() -> None:
    run_migrations(engine)
    with SessionLocal() as db:
        seed_sample(db)


if __name__ == "__main__":
    main()
