"""Runs Alembic from inside the app, so startup brings the database to the latest migration.

The same migrations run from the command line: `alembic upgrade head` in the backend folder.
"""

import logging
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, text

log = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parents[2]

# Any constant works: it only has to be the same for every app process sharing the database.
_MIGRATION_LOCK_ID = 7_310_442


def alembic_config(connection: Connection | None = None) -> Config:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    # Keep the app's logging setup: alembic.ini's logger config is for the CLI only.
    config.attributes["configure_logger"] = False
    if connection is not None:
        config.attributes["connection"] = connection
    return config


def run_migrations(engine: Engine) -> None:
    with engine.begin() as connection:
        if connection.dialect.name == "postgresql":
            # Several workers starting together: one migrates, the others wait and find nothing to do.
            connection.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": _MIGRATION_LOCK_ID})
        command.upgrade(alembic_config(connection), "head")
    log.info("Database schema is up to date")
