"""Add soft-deactivation state to employee records.

Revision ID: 0003_employee_active
Revises: 0002_admin_bootstrap
"""
from alembic import op
import sqlalchemy as sa


revision = "0003_employee_active"
down_revision = "0002_admin_bootstrap"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "employees",
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("1"), nullable=False),
    )


def downgrade():
    op.drop_column("employees", "is_active")
