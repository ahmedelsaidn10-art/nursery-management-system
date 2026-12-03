"""Add one-time admin bootstrap state and IP attempt tracking.

Revision ID: 0002_admin_bootstrap
Revises: 0001_initial_schema
"""
from alembic import op
import sqlalchemy as sa


revision = "0002_admin_bootstrap"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "admin_bootstrap_state",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "completed",
            sa.Boolean(),
            server_default=sa.text("0"),
            nullable=False,
        ),
    )
    connection = op.get_bind()
    existing_admin = connection.execute(
        sa.text("SELECT 1 FROM users WHERE role = 'Admin' LIMIT 1")
    ).first() is not None
    op.bulk_insert(
        sa.table(
            "admin_bootstrap_state",
            sa.column("id", sa.Integer()),
            sa.column("completed", sa.Boolean()),
        ),
        [{"id": 1, "completed": existing_admin}],
    )

    op.create_table(
        "admin_bootstrap_attempts",
        sa.Column("ip_hash", sa.String(length=64), primary_key=True, nullable=False),
        sa.Column("window_started_at", sa.DateTime(), nullable=False),
        sa.Column("attempt_count", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade():
    op.drop_table("admin_bootstrap_attempts")
    op.drop_table("admin_bootstrap_state")
