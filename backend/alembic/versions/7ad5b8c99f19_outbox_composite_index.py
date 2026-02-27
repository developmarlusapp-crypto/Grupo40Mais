"""outbox composite index

Revision ID: 7ad5b8c99f19
Revises: 333f40d8be03
Create Date: 2026-02-27 16:19:02.634798

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '7ad5b8c99f19'
down_revision: Union[str, None] = '333f40d8be03'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # índice composto para a consulta principal do dispatcher
    # status + next_retry_at + attempts e já ajuda o order by id
    op.create_index(
        "ix_event_outbox_pick",
        "event_outbox",
        ["status", "next_retry_at", "attempts", "id"],
        unique=False,
    )

    # (opcional) índice pra cleanup por sent_at
    op.create_index(
        "ix_event_outbox_sent_at",
        "event_outbox",
        ["sent_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_event_outbox_sent_at", table_name="event_outbox")
    op.drop_index("ix_event_outbox_pick", table_name="event_outbox")