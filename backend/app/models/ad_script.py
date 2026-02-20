# PATH: app/models/ad_script.py

from datetime import datetime
from sqlalchemy import String, Integer, Text, DateTime, text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base


class AdScript(Base):
    __tablename__ = "ad_scripts"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    name: Mapped[str] = mapped_column(String(120), nullable=False)
    provider: Mapped[str | None] = mapped_column(String(50), nullable=True)

    script_html: Mapped[str] = mapped_column(Text, nullable=False)

    active: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("1"),
    )

    # quem criou (admin); pode ser NULL
    created_by_admin_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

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