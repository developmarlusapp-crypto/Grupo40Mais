"""seed chat suggestions

Revision ID: a12f4c88b221
Revises: 9c21f1a3e7a2
Create Date: 2026-03-02 15:30:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "a12f4c88b221"
down_revision: Union[str, None] = "9c21f1a3e7a2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.bulk_insert(
        sa.table(
            "chat_suggestions",
            sa.column("type", sa.String),
            sa.column("text", sa.String),
            sa.column("sort_order", sa.Integer),
        ),
        [
            # PUBLIC
            {"type": "PUBLIC", "text": "Oi pessoal 👋", "sort_order": 1},
            {"type": "PUBLIC", "text": "Alguém aqui é de SP?", "sort_order": 2},
            {"type": "PUBLIC", "text": "Boa noite, como vocês estão?", "sort_order": 3},

            # PRIVATE
            {"type": "PRIVATE", "text": "Oi, tudo bem?", "sort_order": 1},
            {"type": "PRIVATE", "text": "Vi seu perfil e achei interessante 😊", "sort_order": 2},
            {"type": "PRIVATE", "text": "Como foi seu dia?", "sort_order": 3},
        ],
    )


def downgrade() -> None:
    op.execute("DELETE FROM chat_suggestions")