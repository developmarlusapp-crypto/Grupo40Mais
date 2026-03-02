## app/models/chat_suggestion.py

import sqlalchemy as sa
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class ChatSuggestion(Base):
    __tablename__ = "chat_suggestions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    type: Mapped[str] = mapped_column(
        sa.Enum("PUBLIC", "PRIVATE", name="chat_suggestion_type"),
        nullable=False,
        index=True,
    )

    text: Mapped[str] = mapped_column(sa.String(255), nullable=False)

    is_active: Mapped[int] = mapped_column(
        sa.Integer,
        nullable=False,
        server_default=sa.text("1"),
        index=True,
    )

    sort_order: Mapped[int] = mapped_column(
        sa.Integer,
        nullable=False,
        server_default=sa.text("0"),
    )

    created_at: Mapped[str] = mapped_column(
        sa.DateTime,
        nullable=False,
        server_default=sa.text("CURRENT_TIMESTAMP"),
    )