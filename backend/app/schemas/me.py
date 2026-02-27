# PATH: app/schemas/me.py

from pydantic import BaseModel, Field


class MeUpdateRequest(BaseModel):
    nome: str | None = Field(default=None, min_length=2, max_length=120)
    telefone: str | None = Field(default=None, min_length=8, max_length=20)

    # ✅ NOVO – permitir completar email para usuários antigos
    email: str | None = Field(default=None, min_length=5, max_length=255)

    idade: int | None = Field(default=None, ge=18, le=120)
    genero: str | None = None  # "MASCULINO" | "FEMININO"

    cidade: str | None = Field(default=None, min_length=2, max_length=120)
    conta_ativa: int | None = None  # 0/1
    foto_base64: str | None = None  # data:image/...;base64,...


class MeUpdateResponse(BaseModel):
    ok: bool = True

    nome: str | None = None
    telefone: str | None = None

    # ✅ NOVO – devolver email (não quebra quem ignora)
    email: str | None = None

    idade: int | None = None
    genero: str | None = None

    foto_url: str | None = None
    cidade: str | None = None
    conta_ativa: int | None = None