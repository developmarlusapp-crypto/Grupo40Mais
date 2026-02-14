from pydantic import BaseModel
from datetime import datetime

class UserMeResponse(BaseModel):
    id: int
    nome: str
    telefone: str
    idade: int
    genero: str
    cidade: str
    foto_url: str | None = None
    conta_ativa: int
    role: str
    created_at: datetime | None = None

    class Config:
        from_attributes = True
