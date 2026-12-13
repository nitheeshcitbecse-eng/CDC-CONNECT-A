"""Initial schema: users, invite links, openings, referrals, applications.

Also adopts a database made by the earlier version of the app (create_all on startup,
no Alembic): tables that already exist are kept, and the two columns that version added
later are created if missing. Fresh databases get every table.

Revision ID: 0001
Revises:
Create Date: 2026-12-13
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import context, op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JsonList = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def _timestamps(*, index_created: bool = False) -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False,
                  index=index_created),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    ]


def _create_users() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("role", sa.String(20), nullable=False, index=True),
        sa.Column("status", sa.String(20), nullable=False, index=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("roll_number", sa.String(40), nullable=True),
        sa.Column("phone", sa.String(20), nullable=True),
        sa.Column("batch", sa.Integer(), nullable=True),
        sa.Column("branch", sa.String(20), nullable=True),
        sa.Column("company", sa.String(120), nullable=True),
        sa.Column("designation", sa.String(120), nullable=True),
        sa.Column("avatar_url", sa.String(255), nullable=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_roll_number", "users", ["roll_number"], unique=True)


def _create_invite_links() -> None:
    op.create_table(
        "invite_links",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("token", sa.String(64), nullable=False),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False, index=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_invite_links_token", "invite_links", ["token"], unique=True)


def _create_openings() -> None:
    op.create_table(
        "openings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("type", sa.String(20), nullable=False, index=True),
        sa.Column("company", sa.String(120), nullable=False, index=True),
        sa.Column("role", sa.String(120), nullable=False),
        sa.Column("interview_date", sa.Date(), nullable=True),
        sa.Column("apply_by", sa.Date(), nullable=False, index=True),
        sa.Column("location", sa.String(120), nullable=False),
        sa.Column("batch_from", sa.Integer(), nullable=False),
        sa.Column("batch_to", sa.Integer(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, index=True),
        *_timestamps(index_created=True),
    )


def _create_referrals() -> None:
    op.create_table(
        "referrals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("alumni_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False,
                  index=True),
        sa.Column("company", sa.String(120), nullable=False, index=True),
        sa.Column("role", sa.String(120), nullable=False),
        sa.Column("job_type", sa.String(20), nullable=False),
        sa.Column("location", sa.String(120), nullable=False),
        sa.Column("referral_count", sa.Integer(), nullable=False),
        sa.Column("apply_by", sa.Date(), nullable=False, index=True),
        sa.Column("branches", JsonList, nullable=False),
        sa.Column("batches", JsonList, nullable=False),
        sa.Column("min_cgpa", sa.Float(), nullable=True),
        sa.Column("jd_link", sa.String(500), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, index=True),
        *_timestamps(index_created=True),
    )


def _create_applications() -> None:
    op.create_table(
        "applications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("opening_id", sa.Integer(), sa.ForeignKey("openings.id", ondelete="CASCADE"), nullable=False,
                  index=True),
        sa.Column("alumni_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False,
                  index=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("opening_id", "alumni_id", name="uq_application_opening_alumni"),
    )


# In dependency order: a table's foreign keys point at tables earlier in the list.
TABLES = [
    ("users", _create_users),
    ("invite_links", _create_invite_links),
    ("openings", _create_openings),
    ("referrals", _create_referrals),
    ("applications", _create_applications),
]

# Columns the earlier app added to tables that already existed.
LEGACY_COLUMNS = [
    ("users", sa.Column("avatar_url", sa.String(255), nullable=True)),
    ("users", sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True)),
]


def upgrade() -> None:
    if context.is_offline_mode():
        # `alembic upgrade head --sql` has no database to look at: print the full schema.
        for _, create in TABLES:
            create()
        return

    inspector = sa.inspect(op.get_bind())
    existing = set(inspector.get_table_names())

    for name, create in TABLES:
        if name not in existing:
            create()

    for table, column in LEGACY_COLUMNS:
        if table in existing and column.name not in {c["name"] for c in inspector.get_columns(table)}:
            op.add_column(table, column)


def downgrade() -> None:
    for name, _ in reversed(TABLES):
        op.drop_table(name)
