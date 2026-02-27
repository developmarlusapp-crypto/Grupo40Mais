# PATH: app/models/user.py

from datetime import datetime

from sqlalchemy import String, Integer, DateTime, Enum, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    nome: Mapped[str] = mapped_column(String(120), nullable=False)
    telefone: Mapped[str] = mapped_column(String(20), nullable=False, unique=True, index=True)

    # ✅ NOVO – email (nullable no banco para não quebrar usuários antigos)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True, unique=True, index=True)

    senha_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    idade: Mapped[int] = mapped_column(Integer, nullable=False)
    genero: Mapped[str] = mapped_column(
        Enum("MASCULINO", "FEMININO", name="user_genero"),
        nullable=False,
    )

    cidade: Mapped[str] = mapped_column(String(120), nullable=False)

    foto_url: Mapped[str | None] = mapped_column(String(255), nullable=True)

    conta_ativa: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("1"))
    role: Mapped[str] = mapped_column(String(20), nullable=False, server_default=text("'USER'"))

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # ✅ NOVO – Presence MVP
    last_seen_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
        index=True,
    )