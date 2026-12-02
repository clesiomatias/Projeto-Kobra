"""Add administrator accounts and active status.

Revision ID: a7421cf93d20
Revises: fee85f082a5f
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7421cf93d20"
down_revision: Union[str, None] = "fee85f082a5f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE userrole ADD VALUE IF NOT EXISTS 'admin'")
    op.add_column(
        "users",
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
    )


def downgrade() -> None:
    op.drop_column("users", "is_active")
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM users WHERE role = 'admin') THEN
                RAISE EXCEPTION 'Cannot remove admin role while admin users exist.';
            END IF;
        END $$;
        """
    )
    op.execute("ALTER TYPE userrole RENAME TO userrole_with_admin")
    op.execute("CREATE TYPE userrole AS ENUM ('aluno', 'professor')")
    op.execute(
        "ALTER TABLE users ALTER COLUMN role TYPE userrole "
        "USING role::text::userrole"
    )
    op.execute("DROP TYPE userrole_with_admin")
