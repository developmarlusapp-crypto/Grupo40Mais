## app/models/chat_suggestion.py

from sqlalchemy import DateTime, Enum, String, Integer, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class ChatSuggestion(Base):
    __tablename__ = "chat_suggestions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    type: Mapped[str] = mapped_column(
        Enum("PUBLIC", "PRIVATE", name="chat_suggestion_type"),
        nullable=False,
        index=True,
    )

    text: Mapped[str] = mapped_column(String(255), nullable=False)

    is_active: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("1"),
        index=True,
    )

    sort_order: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        server_default=text("0"),
    )

    created_at: Mapped[str] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )