# PATH: app/schemas/chat.py

from pydantic import BaseModel, Field
from app.schemas.chat_reactions import ReactionSummary


class ReplyPreview(BaseModel):
    id: int
    sender_nome: str
    content_snippet: str


class PublicMessageCreateRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)
    reply_to_message_id: int | None = Field(default=None, ge=1)


class PublicMessageResponse(BaseModel):
    id: int
    conversation_id: int
    sender_user_id: int
    sender_nome: str
    sender_foto_url: str | None = None

    content: str

    # mídia
    image_url: str | None = None
    message_type: str = "TEXT"
    audio_url: str | None = None
    audio_duration_ms: int | None = None

    created_at: str

    reply_to_message_id: int | None = None
    reply_preview: ReplyPreview | None = None
    reactions: list[ReactionSummary] = []


class PublicMessagesListResponse(BaseModel):
    conversation_id: int
    items: list[PublicMessageResponse]