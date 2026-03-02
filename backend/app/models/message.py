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

    # ✅ NOVO: reply
    reply_to_message_id: Mapped[int | None] = mapped_column(
        ForeignKey("messages.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # relacionamento opcional
    reply_to = relationship(
        "Message",
        remote_side="Message.id",
        uselist=False,
        lazy="joined",
    )

    # ✅ mantém como está (NÃO muda): texto obrigatório continua
    content: Mapped[str] = mapped_column(Text, nullable=False)

    # ✅ NOVO: imagem (só será usada no PV)
    image_url: Mapped[str | None] = mapped_column(String(255), nullable=True)

    created_at: Mapped[str] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
        index=True,
    )


# Índice otimizado pro polling: buscar por conversation_id e ordenar/filtrar por id
Index("ix_messages_conversation_id_id", Message.conversation_id, Message.id)