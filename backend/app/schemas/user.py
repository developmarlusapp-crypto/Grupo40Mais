# PATH: app/schemas/user.py

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class UserMeResponse(BaseModel):
    id: int
    nome: str
    telefone: str

    # ✅ NOVO
    email: str | None = None

    idade: int
    genero: str
    cidade: str
    foto_url: str | None = None
    conta_ativa: int
    role: str
    created_at: datetime | None = None

    class Config:
        from_attributes = True


# -------------------------
# Members (Browse)
# -------------------------
class MembersBrowseItem(BaseModel):
    id: int
    nome: str
    idade: int
    genero: Literal["MASCULINO", "FEMININO"]
    cidade: str
    foto_url: str | None = None

    class Config:
        from_attributes = True


class MembersBrowseResponse(BaseModel):
    items: list[MembersBrowseItem]
    total: int
    has_more: bool


# -------------------------
# Users (Latest)
# -------------------------
class LatestUserResponse(BaseModel):
    id: int
    nome: str
    idade: int | None = None
    cidade: str | None = None
    foto_url: str | None = None
    created_at: datetime | None = None

    class Config:
        from_attributes = True