# PATH: app/models/ad_placement.py

from datetime import datetime
from sqlalchemy import String, Integer, DateTime, text, Enum, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base


class AdPlacement(Base):
    __tablename__ = "ad_placements"
    __table_args__ = (
        UniqueConstraint("key", name="uq_ad_placements_key"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    # chave do local (ex: APP_HOME_TOP, ADMIN_DASHBOARD_TOP)
    key: Mapped[str] = mapped_column(String(80), nullable=False)

    # descrição humana
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # onde aparece (APP | ADMIN) — no DB é "context"
    context: Mapped[str] = mapped_column(
        Enum("APP", "ADMIN", name="ad_placement_context"),
        nullable=False,
        server_default=text("'APP'"),
    )

    active: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("1"),
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
        server_onupdate=text("CURRENT_TIMESTAMP"),
    )