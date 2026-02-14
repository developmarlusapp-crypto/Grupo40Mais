# PATH: app/schemas/chat.py
from pydantic import BaseModel, Field


class PublicMessageCreateRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)


class PublicMessageResponse(BaseModel):
    id: int
    conversation_id: int
    sender_user_id: int
    sender_nome: str
    sender_foto_url: str | None = None  # ✅ NOVO
    content: str
    created_at: str


class PublicMessagesListResponse(BaseModel):
    conversation_id: int
    items: list[PublicMessageResponse]
