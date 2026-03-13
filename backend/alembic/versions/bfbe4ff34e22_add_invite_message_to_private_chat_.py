"""add invite message to private chat invites

Revision ID: bfbe4ff34e22
Revises: 20be678b84ec
Create Date: 2026-03-13 17:53:54.746766

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bfbe4ff34e22'
down_revision: Union[str, None] = '20be678b84ec'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():

    op.add_column(
        "private_chat_invites",
        sa.Column(
            "invite_message",
            sa.String(length=240),
            nullable=False,
            server_default=sa.text("''"),
        ),
    )


def downgrade():

    op.drop_column(
        "private_chat_invites",
        "invite_message",
    )