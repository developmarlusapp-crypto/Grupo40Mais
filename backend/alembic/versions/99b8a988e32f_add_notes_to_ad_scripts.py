"""add notes to ad_scripts

Revision ID: 99b8a988e32f
Revises: cfd30b41e4e4
Create Date: 2026-02-20 08:36:24.180415
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "99b8a988e32f"
down_revision: Union[str, None] = "cfd30b41e4e4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ad_scripts",
        sa.Column("notes", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("ad_scripts", "notes")