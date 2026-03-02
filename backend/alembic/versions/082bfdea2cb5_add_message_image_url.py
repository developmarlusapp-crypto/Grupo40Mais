"""add message image_url

Revision ID: 082bfdea2cb5
Revises: 726096bf2887
Create Date: 2026-03-02 19:16:18.588107

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '082bfdea2cb5'
down_revision: Union[str, None] = '726096bf2887'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.add_column("messages", sa.Column("image_url", sa.String(length=255), nullable=True))


def downgrade():
    op.drop_column("messages", "image_url")
