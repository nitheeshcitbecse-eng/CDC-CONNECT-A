"""Load demo alumni, referrals and openings.

Usage (from the backend folder):  python -m scripts.seed_demo
"""

from app.core.migrations import run_migrations
from app.database import SessionLocal, engine
from app.services.seed_service import DEMO_PASSWORD, ensure_cdc_admin, seed_demo


def main() -> None:
    run_migrations(engine)
    with SessionLocal() as db:
        ensure_cdc_admin(db)
        if seed_demo(db):
            print(f"Demo data loaded. Alumni login: arjun.r@nimbuslabs.com / {DEMO_PASSWORD}")
        else:
            print("Data already exists - nothing to seed.")


if __name__ == "__main__":
    main()