"""Alembic migrations build exactly the schema the models describe, and adopt older databases."""

import os
import tempfile

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text

import app.models  # noqa: F401
from app.core.migrations import run_migrations
from app.database import Base


def _fresh_engine():
    path = os.path.join(tempfile.mkdtemp(prefix="cdc-migrations-"), "db.sqlite")
    return create_engine(f"sqlite:///{path}")


def _schema_diff(engine) -> list:
    with engine.connect() as connection:
        context = MigrationContext.configure(connection, opts={"compare_type": True})
        return compare_metadata(context, Base.metadata)


def test_upgrade_matches_models():
    engine = _fresh_engine()
    run_migrations(engine)
    assert _schema_diff(engine) == []
    with engine.connect() as connection:
        assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar() == "0003"
    assert inspect(engine).has_table("avatars")


def test_upgrade_twice_is_a_no_op():
    engine = _fresh_engine()
    run_migrations(engine)
    run_migrations(engine)
    assert _schema_diff(engine) == []


def test_adopts_database_from_create_all_era():
    engine = _fresh_engine()
    # The earlier app: tables from create_all(), before users had these two columns, no Alembic.
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE users DROP COLUMN avatar_url"))
        connection.execute(text("ALTER TABLE users DROP COLUMN last_login_at"))
        connection.execute(
            text("INSERT INTO users (role, status, name, email, password_hash, created_at, updated_at) "
                 "VALUES ('cdc', 'verified', 'CDC', 'cdc@example.com', 'x', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
        )

    run_migrations(engine)

    columns = {c["name"] for c in inspect(engine).get_columns("users")}
    assert {"avatar_url", "last_login_at"} <= columns
    with engine.connect() as connection:
        assert connection.execute(text("SELECT email FROM users")).scalar() == "cdc@example.com"
    assert _schema_diff(engine) == []
