"""unique_message_reaction_per_user

Revision ID: 726096bf2887
Revises: ed0d1e6c844f
Create Date: 2026-03-02 18:05:31.717668

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '726096bf2887'
down_revision: Union[str, None] = 'ed0d1e6c844f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.execute("""
        DELETE mr1 FROM message_reactions mr1
        INNER JOIN message_reactions mr2
        WHERE 
            mr1.id > mr2.id
            AND mr1.message_id = mr2.message_id
            AND mr1.user_id = mr2.user_id
    """)

    op.create_unique_constraint(
        "uq_message_reaction_message_user",
        "message_reactions",
        ["message_id", "user_id"],
    )


def downgrade():
    op.drop_constraint(
        "uq_message_reaction_message_user",
        "message_reactions",
        type_="unique",
    )