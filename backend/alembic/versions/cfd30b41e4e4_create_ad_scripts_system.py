"""create ad scripts system

Revision ID: cfd30b41e4e4
Revises: 22696c9e2671
Create Date: 2026-02-20 08:14:44.590502

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import text


# revision identifiers, used by Alembic.
revision: str = "cfd30b41e4e4"
down_revision: Union[str, None] = "22696c9e2671"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # -----------------------------
    # ad_scripts
    # -----------------------------
    op.create_table(
        "ad_scripts",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("provider", sa.String(length=50), nullable=True),
        # HTML/JS completo do anúncio (ex: <script>...</script>)
        sa.Column("script_html", sa.Text(), nullable=False),
        sa.Column("active", sa.Integer(), nullable=False, server_default=text("1")),
        # quem criou (admin); mantém histórico sem quebrar caso o user seja removido
        sa.Column(
            "created_by_admin_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
            server_onupdate=text("CURRENT_TIMESTAMP"),
        ),
    )

    op.create_index("ix_ad_scripts_active", "ad_scripts", ["active"], unique=False)
    op.create_index("ix_ad_scripts_created_by_admin_id", "ad_scripts", ["created_by_admin_id"], unique=False)

    # -----------------------------
    # ad_placements
    # -----------------------------
    op.create_table(
        "ad_placements",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        # chave do local (ex: APP_HOME_TOP, APP_MEMBERS_INLINE_1, ADMIN_DASHBOARD_TOP)
        sa.Column("key", sa.String(length=80), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=True),
        # onde isso aparece (pra separar app vs admin)
        sa.Column(
            "context",
            sa.Enum("APP", "ADMIN", name="ad_placement_context"),
            nullable=False,
            server_default=text("'APP'"),
        ),
        sa.Column("active", sa.Integer(), nullable=False, server_default=text("1")),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
            server_onupdate=text("CURRENT_TIMESTAMP"),
        ),
        sa.UniqueConstraint("key", name="uq_ad_placements_key"),
    )

    op.create_index("ix_ad_placements_active", "ad_placements", ["active"], unique=False)
    op.create_index("ix_ad_placements_context", "ad_placements", ["context"], unique=False)

    # -----------------------------
    # ad_script_placements (vínculo script <-> placement)
    # -----------------------------
    op.create_table(
        "ad_script_placements",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("script_id", sa.Integer(), nullable=False),
        sa.Column("placement_id", sa.Integer(), nullable=False),

        # liga/desliga esse vínculo sem apagar
        sa.Column("active", sa.Integer(), nullable=False, server_default=text("1")),

        # menor = mais prioridade (ex: 10 aparece antes de 100)
        sa.Column("priority", sa.Integer(), nullable=False, server_default=text("100")),

        # janelas opcionais de exibição
        sa.Column("starts_at", sa.DateTime(), nullable=True),
        sa.Column("ends_at", sa.DateTime(), nullable=True),

        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),

        sa.ForeignKeyConstraint(
            ["script_id"],
            ["ad_scripts.id"],
            name="fk_ad_script_placements_script_id",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["placement_id"],
            ["ad_placements.id"],
            name="fk_ad_script_placements_placement_id",
            ondelete="CASCADE",
        ),

        # evita duplicar o mesmo script no mesmo lugar
        sa.UniqueConstraint("script_id", "placement_id", name="uq_ad_script_placements_script_placement"),
    )

    op.create_index("ix_ad_script_placements_script_id", "ad_script_placements", ["script_id"], unique=False)
    op.create_index("ix_ad_script_placements_placement_id", "ad_script_placements", ["placement_id"], unique=False)
    op.create_index(
        "ix_ad_script_placements_lookup",
        "ad_script_placements",
        ["placement_id", "active", "priority"],
        unique=False,
    )


def downgrade() -> None:
    # ordem reversa por FK
    op.drop_index("ix_ad_script_placements_lookup", table_name="ad_script_placements")
    op.drop_index("ix_ad_script_placements_placement_id", table_name="ad_script_placements")
    op.drop_index("ix_ad_script_placements_script_id", table_name="ad_script_placements")
    op.drop_table("ad_script_placements")

    op.drop_index("ix_ad_placements_context", table_name="ad_placements")
    op.drop_index("ix_ad_placements_active", table_name="ad_placements")
    op.drop_table("ad_placements")

    op.drop_index("ix_ad_scripts_created_by_admin_id", table_name="ad_scripts")
    op.drop_index("ix_ad_scripts_active", table_name="ad_scripts")
    op.drop_table("ad_scripts")