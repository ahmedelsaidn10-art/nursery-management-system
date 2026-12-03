"""Add per-employee permission to manage teacher records.

Revision ID: 0004_employee_teacher_perm
Revises: 0003_employee_active
"""
from alembic import op
import sqlalchemy as sa


revision = "0004_employee_teacher_perm"
down_revision = "0003_employee_active"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "users",
        sa.Column("can_manage_teachers", sa.Boolean(), server_default=sa.text("0"), nullable=False),
    )


def downgrade():
    op.drop_column("users", "can_manage_teachers")
