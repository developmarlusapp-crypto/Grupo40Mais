# PATH: app/schemas/admin.py

from datetime import datetime
from pydantic import BaseModel, Field


# -------------------------
# Users
# -------------------------
class AdminUserListItem(BaseModel):
    id: int
    nome: str
    telefone: str
    idade: int
    genero: str
    cidade: str
    conta_ativa: int
    role: str
    created_at: datetime | None = None

    class Config:
        from_attributes = True


class AdminUsersListResponse(BaseModel):
    items: list[AdminUserListItem]
    total: int = 0
    has_more: bool = False


class AdminUserUpdateRequest(BaseModel):
    conta_ativa: int | None = Field(default=None, description="1=ativo, 0=inativo")
    role: str | None = Field(default=None, description="USER | ADMIN")


# ✅ Stats
class AdminUsersStatsResponse(BaseModel):
    total: int
    ativos: int

    # ✅ NOVO (preferido)
    inativos: int

    # ✅ compat antigo (mantém pra não quebrar nada)
    pausados: int

    deletados: int


# -------------------------
# Reports
# -------------------------
class AdminReportUserMini(BaseModel):
    id: int
    nome: str
    telefone: str

    class Config:
        from_attributes = True


class AdminReportListItem(BaseModel):
    id: int
    reporter_user_id: int
    target_user_id: int

    reporter: AdminReportUserMini | None = None
    target: AdminReportUserMini | None = None

    reason: str
    details: str | None
    context: str
    conversation_id: int | None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class AdminReportsListResponse(BaseModel):
    items: list[AdminReportListItem]
    total: int = 0
    has_more: bool = False


class AdminReportUpdateRequest(BaseModel):
    status: str = Field(..., description="RESOLVED | IGNORED")


# -------------------------
# Subscriptions
# -------------------------
class AdminRenewSubscriptionRequest(BaseModel):
    user_id: int = Field(..., ge=1)
    days: int = Field(..., ge=1, le=3650)
    price_cents: int | None = Field(default=None, ge=0)
    plan_name: str | None = Field(default=None, max_length=50)


class AdminRenewSubscriptionResponse(BaseModel):
    user_id: int
    subscription_id: int
    starts_at: str
    ends_at: str
    type: str


# -------------------------
# Settings (Trial)
# -------------------------
class AdminTrialSettingsResponse(BaseModel):
    trial_enabled: int
    trial_days: int


class AdminTrialSettingsUpdateRequest(BaseModel):
    trial_enabled: int = Field(..., ge=0, le=1)
    trial_days: int = Field(..., ge=0, le=365)