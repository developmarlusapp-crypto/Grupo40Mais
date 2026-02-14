# PATH: alembic/versions/1f4b2c9d6a31_create_private_invites_and_participants.py
"""create private_chat_invites and conversation_participants tables

Revision ID: 1f4b2c9d6a31
Revises: 9a12b0c1a777
Create Date: 2026-02-14 00:10:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "1f4b2c9d6a31"
down_revision: Union[str, None] = "9a12b0c1a777"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- conversation_participants ---
    op.create_table(
        "conversation_participants",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("conversation_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("conversation_id", "user_id", name="uq_conversation_participants_conversation_user"),
    )
    op.create_index(
        "ix_conversation_participants_user_id",
        "conversation_participants",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        "ix_conversation_participants_conversation_id",
        "conversation_participants",
        ["conversation_id"],
        unique=False,
    )

    # --- private_chat_invites ---
    op.create_table(
        "private_chat_invites",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("from_user_id", sa.Integer(), nullable=False),
        sa.Column("to_user_id", sa.Integer(), nullable=False),
        sa.Column(
            "status",
            sa.Enum("PENDING", "ACCEPTED", "IGNORED", name="invite_status"),
            server_default=sa.text("'PENDING'"),
            nullable=False,
        ),
        sa.Column("conversation_id", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column("responded_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["from_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["to_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index("ix_private_chat_invites_from_user_id", "private_chat_invites", ["from_user_id"], unique=False)
    op.create_index("ix_private_chat_invites_to_user_id", "private_chat_invites", ["to_user_id"], unique=False)
    op.create_index("ix_private_chat_invites_status", "private_chat_invites", ["status"], unique=False)
    op.create_index(
        "ix_private_chat_invites_to_status_created",
        "private_chat_invites",
        ["to_user_id", "status", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_private_chat_invites_pair_pending_guard",
        "private_chat_invites",
        ["from_user_id", "to_user_id", "status"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_private_chat_invites_pair_pending_guard", table_name="private_chat_invites")
    op.drop_index("ix_private_chat_invites_to_status_created", table_name="private_chat_invites")
    op.drop_index("ix_private_chat_invites_status", table_name="private_chat_invites")
    op.drop_index("ix_private_chat_invites_to_user_id", table_name="private_chat_invites")
    op.drop_index("ix_private_chat_invites_from_user_id", table_name="private_chat_invites")
    op.drop_table("private_chat_invites")

    op.drop_index("ix_conversation_participants_conversation_id", table_name="conversation_participants")
    op.drop_index("ix_conversation_participants_user_id", table_name="conversation_participants")
    op.drop_table("conversation_participants")

    # enums
    op.execute("DROP TYPE IF EXISTS invite_status")
