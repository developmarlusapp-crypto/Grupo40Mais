"""add CHAT to ad_placements context enum

Revision ID: b3c3eb383edc
Revises: 99b8a988e32f
Create Date: 2026-02-20 10:10:41.032185

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b3c3eb383edc'
down_revision: Union[str, None] = '99b8a988e32f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None



def upgrade():
    op.execute(
        "ALTER TABLE ad_placements MODIFY context ENUM('APP','ADMIN','CHAT') NOT NULL"
    )

def downgrade():
    op.execute(
        "ALTER TABLE ad_placements MODIFY context ENUM('APP','ADMIN') NOT NULL"
    )