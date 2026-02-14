# PATH: app/schemas/moderation.py
from pydantic import BaseModel, Field


# -------------------------
# Blocks
# -------------------------
class BlockResponse(BaseModel):
    id: int
    blocker_user_id: int
    blocked_user_id: int

    blocked_user_nome: str | None = None  # ✅ NOVO
    blocked_user_foto_url: str | None = None  # ✅ NOVO

    created_at: str


class BlocksListResponse(BaseModel):
    items: list[BlockResponse]


# -------------------------
# Reports
# -------------------------
class ReportCreateRequest(BaseModel):
    target_user_id: int = Field(..., ge=1)
    reason: str = Field(..., min_length=2, max_length=50)
    details: str | None = Field(default=None, max_length=2000)
    context: str = Field(..., description="PUBLIC_CHAT | PRIVATE_CHAT | PROFILE")
    conversation_id: int | None = Field(default=None, ge=1)


class ReportResponse(BaseModel):
    id: int
    reporter_user_id: int
    target_user_id: int
    reason: str
    details: str | None
    context: str
    conversation_id: int | None
    status: str
    created_at: str


class MyReportsListResponse(BaseModel):
    items: list[ReportResponse]
