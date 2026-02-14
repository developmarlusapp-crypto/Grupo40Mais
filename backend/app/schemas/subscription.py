# PATH: app/schemas/subscription.py

from pydantic import BaseModel


class MeSubscriptionResponse(BaseModel):
    active: bool
    type: str | None = None  # TRIAL | PAID
    starts_at: str | None = None
    ends_at: str | None = None
    remaining_seconds: int | None = None
    remaining_days: int | None = None
