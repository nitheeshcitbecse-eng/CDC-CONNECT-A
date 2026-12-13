"""Drop every table and migrate an empty database. DEVELOPMENT ONLY.

Usage (from the backend folder):  python -m scripts.reset_db --yes
"""

import sys

from sqlalchemy import text

import app.models  # noqa: F401 - registers every model on Base.metadata
from app.config import settings
from app.core.migrations import run_migrations
from app.database import Base, SessionLocal, engine
from app.services.seed_service import ensure_cdc_admin


def main() -> None:
    if settings.is_production:
        sys.exit("Refusing to reset the database when ENV=production.")
    if "--yes" not in sys.argv:
        sys.exit("This deletes ALL data. Re-run with --yes to confirm.")
    Base.metadata.drop_all(bind=engine)
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
    run_migrations(engine)
    with SessionLocal() as db:
        ensure_cdc_admin(db)
    print("Database reset. CDC admin account recreated.")


if __name__ == "__main__":
    main()
