# PATH: app/models/message.py

from sqlalchemy import DateTime, ForeignKey, Index, Text, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    sender_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    reply_to_message_id: Mapped[int | None] = mapped_column(
        ForeignKey("messages.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    reply_to = relationship(
        "Message",
        remote_side="Message.id",
        uselist=False,
        lazy="joined",
    )

    content: Mapped[str] = mapped_column(Text, nullable=False)

    # imagem (PV)
    image_url: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # ✅ NOVO: tipo (TEXT | IMAGE | AUDIO)
    message_type: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
        server_default=text("'TEXT'"),
        index=True,
    )

    # ✅ NOVO: áudio
    audio_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    audio_duration_ms: Mapped[int | None] = mapped_column(nullable=True)

    created_at: Mapped[str] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
        index=True,
    )


Index("ix_messages_conversation_id_id", Message.conversation_id, Message.id)