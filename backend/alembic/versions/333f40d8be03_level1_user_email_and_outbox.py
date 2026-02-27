# PATH: alembic/versions/333f40d8be03_level1_user_email_and_outbox.py

"""level1 user email and outbox

Revision ID: 333f40d8be03
Revises: b3c3eb383edc
Create Date: 2026-02-27 13:35:26.432891

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "333f40d8be03"
down_revision: Union[str, None] = "b3c3eb383edc"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ------------------------------------------------------------
    # 1) users.email (nullable para não quebrar base existente)
    # ------------------------------------------------------------
    op.add_column(
        "users",
        sa.Column("email", sa.String(length=255), nullable=True),
    )

    # Índice unique para email (MySQL permite múltiplos NULL em UNIQUE)
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    # ------------------------------------------------------------
    # 2) event_outbox (para disparar eventos pro n8n com retry)
    # ------------------------------------------------------------
    op.create_table(
        "event_outbox",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("event_type", sa.String(length=80), nullable=False),
        sa.Column("payload_json", sa.Text(), nullable=False),

        # status e controle de tentativas
        sa.Column("status", sa.String(length=20), nullable=False, server_default=sa.text("'PENDING'")),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("next_retry_at", sa.DateTime(), nullable=True),

        # timestamps
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("sent_at", sa.DateTime(), nullable=True),
    )

    # Índices úteis para worker
    op.create_index("ix_event_outbox_status", "event_outbox", ["status"], unique=False)
    op.create_index("ix_event_outbox_next_retry_at", "event_outbox", ["next_retry_at"], unique=False)
    op.create_index("ix_event_outbox_created_at", "event_outbox", ["created_at"], unique=False)


def downgrade() -> None:
    # outbox
    op.drop_index("ix_event_outbox_created_at", table_name="event_outbox")
    op.drop_index("ix_event_outbox_next_retry_at", table_name="event_outbox")
    op.drop_index("ix_event_outbox_status", table_name="event_outbox")
    op.drop_table("event_outbox")

    # users.email
    op.drop_index("ix_users_email", table_name="users")
    op.drop_column("users", "email")