"""AI resume shortlisting: required skills and shortlist size on openings, resume scoring on applications.

Existing applications were made with one tap and have no resume, so they get the status "no_resume".
Like 0001, columns and the index are added only when missing, so a database whose tables were
made by create_all from the current models is adopted as is.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-16
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import context, op
from sqlalchemy.dialects import postgresql

revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JsonList = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")

STATUS_INDEX = "ix_applications_opening_status"


def _opening_columns() -> list[sa.Column]:
    return [
        sa.Column("required_skills", JsonList, nullable=False, server_default=sa.text("'[]'")),
        sa.Column("shortlist_size", sa.Integer(), nullable=False, server_default=sa.text("3")),
    ]


def _application_columns() -> list[sa.Column]:
    return [
        sa.Column("status", sa.String(20), nullable=False, server_default="no_resume"),
        sa.Column("resume_text", sa.Text(), nullable=True),
        sa.Column("processing_started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_message", sa.String(500), nullable=True),
        sa.Column("skill_match_score", sa.Integer(), nullable=True),
        sa.Column("experience_relevance_score", sa.Integer(), nullable=True),
        sa.Column("final_score", sa.Integer(), nullable=True),
        sa.Column("matched_skills", JsonList, nullable=True),
        sa.Column("missing_skills", JsonList, nullable=True),
        sa.Column("current_company", sa.String(120), nullable=True),
        sa.Column("company_comparison", sa.String(20), nullable=True),
        sa.Column("reason", sa.String(500), nullable=True),
    ]


def _existing_columns(table: str) -> set[str]:
    if context.is_offline_mode():  # `alembic upgrade head --sql`: no database to look at
        return set()
    return {column["name"] for column in sa.inspect(op.get_bind()).get_columns(table)}


def _status_index_exists() -> bool:
    if context.is_offline_mode():
        return False
    return STATUS_INDEX in {index["name"] for index in sa.inspect(op.get_bind()).get_indexes("applications")}


def _add_missing(table: str, columns: list[sa.Column]) -> None:
    existing = _existing_columns(table)
    missing = [column for column in columns if column.name not in existing]
    if not missing:
        return
    # Batch mode: SQLite can't alter most things in place (a no-op wrapper on PostgreSQL).
    with op.batch_alter_table(table) as batch:
        for column in missing:
            batch.add_column(column)


def upgrade() -> None:
    _add_missing("openings", _opening_columns())
    _add_missing("applications", _application_columns())
    if not _status_index_exists():
        op.create_index(STATUS_INDEX, "applications", ["opening_id", "status"])


def downgrade() -> None:
    op.drop_index(STATUS_INDEX, table_name="applications")
    with op.batch_alter_table("applications") as batch:
        for column in reversed(_application_columns()):
            batch.drop_column(column.name)
    with op.batch_alter_table("openings") as batch:
        for column in reversed(_opening_columns()):
            batch.drop_column(column.name)
