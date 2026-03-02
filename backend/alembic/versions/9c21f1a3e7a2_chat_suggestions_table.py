"""chat suggestions table

Revision ID: 9c21f1a3e7a2
Revises: 7ad5b8c99f19
Create Date: 2026-03-02 14:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "9c21f1a3e7a2"
down_revision: Union[str, None] = "7ad5b8c99f19"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "chat_suggestions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),

        # PUBLIC ou PRIVATE
        sa.Column(
            "type",
            sa.Enum("PUBLIC", "PRIVATE", name="chat_suggestion_type"),
            nullable=False,
        ),

        sa.Column("text", sa.String(length=255), nullable=False),

        sa.Column(
            "is_active",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("1"),
        ),

        sa.Column(
            "sort_order",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),

        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
    )

    op.create_index(
        "ix_chat_suggestions_type_active",
        "chat_suggestions",
        ["type", "is_active", "sort_order"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_chat_suggestions_type_active", table_name="chat_suggestions")
    op.drop_table("chat_suggestions")