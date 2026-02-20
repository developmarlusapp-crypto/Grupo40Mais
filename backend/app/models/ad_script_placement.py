# PATH: app/models/ad_script_placement.py

from datetime import datetime
from sqlalchemy import Integer, ForeignKey, DateTime, text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base


class AdScriptPlacement(Base):
    __tablename__ = "ad_script_placements"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    script_id: Mapped[int] = mapped_column(
        ForeignKey("ad_scripts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    placement_id: Mapped[int] = mapped_column(
        ForeignKey("ad_placements.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    active: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("1"),
    )

    priority: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("100"),
    )

    # janelas opcionais (já existem no DB)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )