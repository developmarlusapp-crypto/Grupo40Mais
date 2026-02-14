"""create subscriptions, plans and settings + seed trial

Revision ID: 3c9d1c2e7a11
Revises: 2b7c1a4e9f10
Create Date: 2026-02-14 03:10:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "3c9d1c2e7a11"
down_revision: Union[str, None] = "2b7c1a4e9f10"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- subscription_plans ---
    op.create_table(
        "subscription_plans",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=50), nullable=False),
        sa.Column("days", sa.Integer(), nullable=False),
        sa.Column("price_cents", sa.Integer(), nullable=False),
        sa.Column("active", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_subscription_plans_active", "subscription_plans", ["active"], unique=False)

    # --- subscriptions ---
    op.create_table(
        "subscriptions",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("type", sa.Enum("TRIAL", "PAID", name="subscription_type"), nullable=False),
        sa.Column("plan_id", sa.Integer(), nullable=True),
        sa.Column("starts_at", sa.DateTime(), nullable=False),
        sa.Column("ends_at", sa.DateTime(), nullable=False),
        sa.Column("created_by_admin_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["plan_id"], ["subscription_plans.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by_admin_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_subscriptions_user_id", "subscriptions", ["user_id"], unique=False)
    op.create_index("ix_subscriptions_ends_at", "subscriptions", ["ends_at"], unique=False)

    # --- settings ---
    op.create_table(
        "settings",
        sa.Column("key", sa.String(length=50), nullable=False),
        sa.Column("value", sa.String(length=255), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("key"),
    )

    # --- seed trial settings (idempotente em MySQL) ---
    op.execute(
        sa.text(
            """
            INSERT INTO settings (`key`, `value`)
            VALUES ('trial_enabled', '1')
            ON DUPLICATE KEY UPDATE value=VALUES(value)
            """
        )
    )
    op.execute(
        sa.text(
            """
            INSERT INTO settings (`key`, `value`)
            VALUES ('trial_days', '7')
            ON DUPLICATE KEY UPDATE value=VALUES(value)
            """
        )
    )


def downgrade() -> None:
    op.drop_table("settings")
    op.drop_index("ix_subscriptions_ends_at", table_name="subscriptions")
    op.drop_index("ix_subscriptions_user_id", table_name="subscriptions")
    op.drop_table("subscriptions")
    op.drop_index("ix_subscription_plans_active", table_name="subscription_plans")
    op.drop_table("subscription_plans")

    # enums
    op.execute(sa.text("DROP TYPE IF EXISTS subscription_type"))
