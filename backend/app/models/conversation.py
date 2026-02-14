# app/models/conversation.py
from sqlalchemy import DateTime, Enum, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class Conversation(Base):
    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    # PUBLIC = Sala Geral | PRIVATE = (futuro) 1:1
    type: Mapped[str] = mapped_column(
        Enum("PUBLIC", "PRIVATE", name="conversation_type"),
        nullable=False,
        server_default=text("'PUBLIC'"),
        index=True,
    )

    created_at: Mapped[str] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )
