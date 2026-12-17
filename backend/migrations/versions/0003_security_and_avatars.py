"""Profile photos in the database, and password changes that sign out other devices.

Photos used to be files in UPLOAD_DIR, which hosts like Render wipe on every deploy. Existing
avatar_url values keep working for files still on disk; new uploads are stored in "avatars".
Like 0001 and 0002, this only adds what is missing, so an adopted database is left as is.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-17
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import context, op

revision: str = "0003"
down_revision: str | Sequence[str] | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _user_columns() -> list[sa.Column]:
    return [
        sa.Column("password_changed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("password_change_token", sa.String(64), nullable=True),
    ]


def _inspector():
    return None if context.is_offline_mode() else sa.inspect(op.get_bind())


def upgrade() -> None:
    inspector = _inspector()
    existing = {c["name"] for c in inspector.get_columns("users")} if inspector else set()
    missing = [column for column in _user_columns() if column.name not in existing]
    if missing:
        with op.batch_alter_table("users") as batch:
            for column in missing:
                batch.add_column(column)

    if inspector is None or not inspector.has_table("avatars"):
        op.create_table(
            "avatars",
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("filename", sa.String(80), nullable=False, unique=True),
            sa.Column("content_type", sa.String(40), nullable=False),
            sa.Column("data", sa.LargeBinary(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )


def downgrade() -> None:
    op.drop_table("avatars")
    with op.batch_alter_table("users") as batch:
        for column in reversed(_user_columns()):
            batch.drop_column(column.name)
