# PATH: app/models/private_chat_invite.py

from sqlalchemy import DateTime, Enum, ForeignKey, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class PrivateChatInvite(Base):
    __tablename__ = "private_chat_invites"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    from_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    to_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    status: Mapped[str] = mapped_column(
        Enum("PENDING", "ACCEPTED", "IGNORED", name="invite_status"),
        nullable=False,
        server_default=text("'PENDING'"),
        index=True,
    )

    conversation_id: Mapped[int | None] = mapped_column(
        ForeignKey("conversations.id", ondelete="SET NULL"),
        nullable=True,
    )

    invite_message: Mapped[str] = mapped_column(
        String(240),
        nullable=False,
        server_default=text("''"),
    )

    created_at: Mapped[str] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    responded_at: Mapped[str | None] = mapped_column(DateTime, nullable=True)
