"""Startup seeding: the CDC admin account, plus optional demo data."""

import logging
from datetime import timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import DEFAULT_CDC_ADMIN_PASSWORD, is_local_database, settings
from app.core import clock
from app.core.security import hash_password
from app.models import AccountStatus, Application, Opening, OpeningStatus, Referral, ReferralStatus, Role, User

log = logging.getLogger(__name__)

DEMO_PASSWORD = "Alumni@123"

# Keep in step with the alumni created in seed_demo().
DEMO_EMAILS = (
    "arjun.r@nimbuslabs.com",
    "priya.k@tranquilpay.com",
    "sanjay.v@corvex.io",
    "karthik.m@gmail.com",
    "divya.n@outlook.com",
    "rahul.s@gmail.com",
    "meena.p@gmail.com",
)
DEMO_ROLLS = ("2018CSE001", "2017IT014", "2016ECE022", "2020CSE031", "2019IT008", "2021AID005", "2021EEE019")


def _existing_admin(db: Session) -> User | None:
    return db.scalar(select(User).where(User.role == Role.CDC).order_by(User.id).limit(1))


def ensure_cdc_admin(db: Session) -> User:
    """The CDC owns the app: there is no CDC sign-up, the account comes from settings.

    The settings only create the account the first time. After that the CDC account is found by its
    role, so the CDC can change its email in the app, and nobody else is ever turned into the CDC.
    """
    admin = _existing_admin(db)
    if admin:
        return admin

    email = settings.CDC_ADMIN_EMAIL.strip().lower()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise RuntimeError(
            "CDC_ADMIN_EMAIL belongs to an alumni account, so the CDC account was not created. "
            "Set CDC_ADMIN_EMAIL to an address nobody has registered with."
        )
    exposed = settings.is_production or not is_local_database(settings.DATABASE_URL)
    if exposed and settings.CDC_ADMIN_PASSWORD == DEFAULT_CDC_ADMIN_PASSWORD:
        raise RuntimeError(
            "CDC_ADMIN_PASSWORD is still the example password. Set your own before the first start."
        )

    admin = User(
        role=Role.CDC,
        status=AccountStatus.VERIFIED,
        name=settings.CDC_ADMIN_NAME,
        email=email,
        password_hash=hash_password(settings.CDC_ADMIN_PASSWORD),
    )
    db.add(admin)
    try:
        db.commit()
    except IntegrityError:
        # Another server process created it at the same moment.
        db.rollback()
        admin = _existing_admin(db)
        if admin is None:
            raise
        return admin
    db.refresh(admin)
    log.info("Created the CDC admin account")
    return admin


def _alumni(name, roll, email, phone, batch, branch, company, designation, status=AccountStatus.VERIFIED):
    return User(
        role=Role.ALUMNI,
        status=status,
        name=name,
        roll_number=roll,
        email=email,
        phone=phone,
        batch=batch,
        branch=branch,
        company=company,
        designation=designation,
        password_hash=hash_password(DEMO_PASSWORD),
    )


def seed_demo(db: Session) -> bool:
    """Adds sample data once. Returns False if data already exists."""
    if db.scalar(select(func.count(Referral.id))):
        return False
    # Referrals can all be deleted later; the demo alumni would still be there, and
    # inserting them again would break the unique email/roll number and stop startup.
    if db.scalar(select(User.id).where(or_(User.email.in_(DEMO_EMAILS), User.roll_number.in_(DEMO_ROLLS)))):
        return False

    cdc = ensure_cdc_admin(db)
    try:
        _insert_demo(db, cdc)
    except IntegrityError:
        # Another server process loaded the demo data at the same moment.
        db.rollback()
        return False
    log.info("Demo data loaded (alumni password: %s)", DEMO_PASSWORD)
    return True


def _insert_demo(db: Session, cdc: User) -> None:
    today = clock.today()

    arjun = _alumni("Arjun R", "2018CSE001", "arjun.r@nimbuslabs.com", "+91 98765 43221", 2022, "CSE",
                    "Nimbus Labs", "Senior SDE")
    priya = _alumni("Priya K", "2017IT014", "priya.k@tranquilpay.com", "+91 98400 11223", 2021, "IT",
                    "Tranquil Pay", "Data Analyst")
    sanjay = _alumni("Sanjay V", "2016ECE022", "sanjay.v@corvex.io", "+91 99620 44556", 2020, "ECE",
                     "Corvex Systems", "QA Lead")
    karthik = _alumni("Karthik M", "2020CSE031", "karthik.m@gmail.com", "+91 97000 11414", 2024, "CSE",
                      None, None)
    divya = _alumni("Divya N", "2019IT008", "divya.n@outlook.com", "+91 90000 22288", 2023, "IT",
                    "Zoho", "Member Technical Staff")
    rahul = _alumni("Rahul S", "2021AID005", "rahul.s@gmail.com", "+91 88000 33305", 2025, "AI & DS",
                    None, None)
    meena = _alumni("Meena P", "2021EEE019", "meena.p@gmail.com", "+91 90030 55667", 2025, "EEE",
                    None, None, status=AccountStatus.PENDING)
    db.add_all([arjun, priya, sanjay, karthik, divya, rahul, meena])
    db.flush()

    db.add_all([
        Referral(alumni_id=arjun.id, company="Nimbus Labs", role="SDE 1", job_type="full_time",
                 location="Bengaluru", referral_count=3, apply_by=today + timedelta(days=5),
                 branches=["CSE", "IT", "AI & DS"], batches=[2026, 2027], min_cgpa=7.5,
                 jd_link="https://careers.example.com/nimbus/sde-1",
                 notes="Strong DSA and one solid backend project. Rounds: online test, 2 technical, 1 HR. "
                       "Send resumes as PDF."),
        Referral(alumni_id=priya.id, company="Tranquil Pay", role="Data Analyst Intern", job_type="internship",
                 location="Chennai", referral_count=2, apply_by=today + timedelta(days=10),
                 branches=["CSE", "IT", "AI & DS"], batches=[2027], min_cgpa=7.0,
                 notes="SQL + Excel must. Python is a plus. 6-month internship."),
        Referral(alumni_id=sanjay.id, company="Corvex Systems", role="QA Engineer", job_type="full_time",
                 location="Hyderabad", referral_count=1, apply_by=today + timedelta(days=12),
                 branches=["CSE", "IT", "ECE"], batches=[2026], min_cgpa=6.5,
                 notes="Manual + automation testing basics (Selenium)."),
        Referral(alumni_id=arjun.id, company="Nimbus Labs", role="Frontend Intern", job_type="internship",
                 location="Remote", referral_count=2, apply_by=today + timedelta(days=20),
                 branches=["CSE", "IT"], batches=[2027], status=ReferralStatus.CLOSED),
    ])

    drive = Opening(created_by=cdc.id, type="hiring_drive", company="Corvex Systems", role="Backend Intern",
                    interview_date=today + timedelta(days=8), apply_by=today + timedelta(days=4),
                    location="On campus", batch_from=2022, batch_to=2025, status=OpeningStatus.OPEN,
                    description="6-month backend internship with a pre-placement offer. Rounds: coding test "
                                "and one technical interview. Bring your resume and college ID.")
    interview = Opening(created_by=cdc.id, type="interview", company="Tranquil Pay", role="Data Analyst",
                        interview_date=today + timedelta(days=11), apply_by=today + timedelta(days=7),
                        location="Online", batch_from=2023, batch_to=2025, status=OpeningStatus.OPEN,
                        description="Off-campus interview. SQL, statistics basics and a case-study round.")
    db.add_all([drive, interview])
    db.flush()

    db.add_all([
        Application(opening_id=drive.id, alumni_id=karthik.id),
        Application(opening_id=drive.id, alumni_id=divya.id),
        Application(opening_id=drive.id, alumni_id=rahul.id),
        Application(opening_id=drive.id, alumni_id=arjun.id),
        Application(opening_id=interview.id, alumni_id=divya.id),
    ])
    db.commit()
