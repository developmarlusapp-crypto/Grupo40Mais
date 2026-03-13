# PATH: app/schemas/chat_private.py

from pydantic import BaseModel, Field
from app.schemas.chat_reactions import ReactionSummary

# ---------- Invites ----------
class PrivateInviteCreateRequest(BaseModel):
    to_user_id: int = Field(..., ge=1)
    invite_message: str = Field(default="", max_length=240)


class PrivateInviteResponse(BaseModel):
    id: int
    from_user_id: int
    to_user_id: int
    status: str
    conversation_id: int | None = None
    invite_message: str = ""
    created_at: str
    responded_at: str | None = None

    # ✅ dados do remetente do convite
    from_user_nome: str | None = None
    from_user_foto_url: str | None = None
    from_user_idade: int | None = None
    from_user_cidade: str | None = None


class PrivateInvitesListResponse(BaseModel):
    received_pending: list[PrivateInviteResponse]
    sent_pending: list[PrivateInviteResponse]


class PrivateInviteRespondRequest(BaseModel):
    action: str = Field(..., description="ACCEPT or IGNORE")


# ---------- Conversations ----------
class PrivateConversationListItem(BaseModel):
    conversation_id: int
    other_user_id: int
    other_user_nome: str

    other_user_foto_url: str | None = None
    other_user_idade: int | None = None
    other_user_cidade: str | None = None


class PrivateConversationsListResponse(BaseModel):
    items: list[PrivateConversationListItem]


# ---------- Messages ----------
class ReplyPreview(BaseModel):
    id: int
    sender_nome: str
    content_snippet: str


class PrivateMessageCreateRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)
    reply_to_message_id: int | None = Field(default=None, ge=1)


class PrivateMessageResponse(BaseModel):
    id: int
    conversation_id: int
    sender_user_id: int
    sender_nome: str

    sender_foto_url: str | None = None
    sender_idade: int | None = None
    sender_cidade: str | None = None

    content: str

    image_url: str | None = None
    message_type: str = "TEXT"
    audio_url: str | None = None
    audio_duration_ms: int | None = None

    created_at: str

    reply_to_message_id: int | None = None
    reply_preview: ReplyPreview | None = None
    reactions: list[ReactionSummary] = []


class PrivateMessagesListResponse(BaseModel):
    conversation_id: int
    items: list[PrivateMessageResponse]
