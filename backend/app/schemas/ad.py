# PATH: app/schemas/ad.py

from pydantic import BaseModel, Field
from datetime import datetime


class AdminAdScriptCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    provider: str | None = None
    script_html: str = Field(..., min_length=10)
    active: int = 1
    notes: str | None = None

    # ✅ novos
    placements: list[str] = Field(default_factory=list, description="Lista de AdPlacement.key")


class AdminAdScriptUpdateRequest(BaseModel):
    name: str | None = None
    provider: str | None = None
    script_html: str | None = None
    active: int | None = None
    notes: str | None = None

    # ✅ novos
    placements: list[str] | None = Field(default=None, description="Lista de AdPlacement.key")


class AdminAdScriptResponse(BaseModel):
    id: int
    name: str
    provider: str | None
    script_html: str
    active: int
    notes: str | None

    # ✅ novos (pra editar no front)
    placements: list[str] = Field(default_factory=list)

    class Config:
        from_attributes = True


class AdminAdPlacementResponse(BaseModel):
    id: int
    key: str
    description: str | None
    context: str
    active: int
    created_at: datetime | None = None
    updated_at: datetime | None = None

    class Config:
        from_attributes = True


class PublicAdResponse(BaseModel):
    id: int
    script_html: str
    priority: int