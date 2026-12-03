"""Allow deleting the initial admin while keeping attributed records.

Revision ID: 0005_admin_self_deletion
Revises: 0004_employee_teacher_perm
"""
from alembic import op
import sqlalchemy as sa


revision = "0005_admin_self_deletion"
down_revision = "0004_employee_teacher_perm"
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column(
        "attendance",
        "marked_by",
        existing_type=sa.Integer(),
        existing_nullable=False,
        nullable=True,
    )
    op.alter_column(
        "child_notes",
        "author_id",
        existing_type=sa.Integer(),
        existing_nullable=False,
        nullable=True,
    )


def downgrade():
    connection = op.get_bind()
    attendance_attributions = connection.execute(
        sa.text("SELECT COUNT(*) FROM attendance WHERE marked_by IS NULL")
    ).scalar_one()
    note_attributions = connection.execute(
        sa.text("SELECT COUNT(*) FROM child_notes WHERE author_id IS NULL")
    ).scalar_one()
    if attendance_attributions or note_attributions:
        raise RuntimeError(
            "Cannot restore required account attribution while deleted-admin records exist."
        )

    op.alter_column(
        "attendance",
        "marked_by",
        existing_type=sa.Integer(),
        existing_nullable=True,
        nullable=False,
    )
    op.alter_column(
        "child_notes",
        "author_id",
        existing_type=sa.Integer(),
        existing_nullable=True,
        nullable=False,
    )
