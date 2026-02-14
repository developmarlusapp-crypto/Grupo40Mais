## app/schemas/auth.py

from pydantic import BaseModel, Field

class RegisterRequest(BaseModel):
    nome: str = Field(min_length=2, max_length=120)
    telefone: str = Field(min_length=8, max_length=20)
    senha: str = Field(min_length=6, max_length=128)
    idade: int = Field(ge=18, le=120)
    genero: str
    cidade: str = Field(min_length=2, max_length=120)

class LoginRequest(BaseModel):
    telefone: str
    senha: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
