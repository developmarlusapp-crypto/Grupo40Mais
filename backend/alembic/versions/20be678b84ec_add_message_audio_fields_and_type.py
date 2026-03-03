"""add message audio fields and type

Revision ID: 20be678b84ec
Revises: 082bfdea2cb5
Create Date: 2026-03-02 21:29:08.311238

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20be678b84ec'
down_revision: Union[str, None] = '082bfdea2cb5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    # ✅ tipo da mensagem (TEXT | IMAGE | AUDIO)
    op.add_column(
        "messages",
        sa.Column(
            "message_type",
            sa.String(length=10),
            nullable=False,
            server_default=sa.text("'TEXT'"),
        ),
    )

    # ✅ áudio
    op.add_column("messages", sa.Column("audio_url", sa.String(length=255), nullable=True))
    op.add_column("messages", sa.Column("audio_duration_ms", sa.Integer(), nullable=True))

    # índices úteis
    op.create_index("ix_messages_message_type", "messages", ["message_type"])


def downgrade():
    op.drop_index("ix_messages_message_type", table_name="messages")
    op.drop_column("messages", "audio_duration_ms")
    op.drop_column("messages", "audio_url")
    op.drop_column("messages", "message_type")