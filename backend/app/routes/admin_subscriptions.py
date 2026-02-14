# PATH: app/routes/admin_subscriptions.py

from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.models.subscription import Subscription
from app.models.subscription_plan import SubscriptionPlan
from app.schemas.admin import AdminRenewSubscriptionRequest, AdminRenewSubscriptionResponse
from app.utils.deps import get_current_admin

router = APIRouter(prefix="/admin/subscriptions", tags=["Admin - Subscriptions"])


@router.post("/renew", response_model=AdminRenewSubscriptionResponse)
def renew_subscription(
    payload: AdminRenewSubscriptionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    target = db.query(User).filter(User.id == payload.user_id, User.deleted_at.is_(None)).first()
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    now = datetime.utcnow()
    days = int(payload.days)
    add_delta = timedelta(days=days)

    plan_id = None
    if payload.plan_name:
        plan = (
            db.query(SubscriptionPlan)
            .filter(SubscriptionPlan.name == payload.plan_name.strip())
            .first()
        )
        if not plan:
            plan = SubscriptionPlan(
                name=payload.plan_name.strip(),
                days=days,
                price_cents=int(payload.price_cents or 0),
                active=1,
            )
            db.add(plan)
            db.commit()
            db.refresh(plan)
        plan_id = plan.id

    current = (
        db.query(Subscription)
        .filter(Subscription.user_id == target.id)
        .order_by(Subscription.ends_at.desc())
        .first()
    )

    if current and current.ends_at > now:
        starts_at = current.starts_at
        ends_at = current.ends_at + add_delta
    else:
        starts_at = now
        ends_at = now + add_delta

    sub = Subscription(
        user_id=target.id,
        type="PAID",
        plan_id=plan_id,
        starts_at=starts_at,
        ends_at=ends_at,
        created_by_admin_id=admin.id,
    )

    db.add(sub)
    db.commit()
    db.refresh(sub)

    return AdminRenewSubscriptionResponse(
        user_id=target.id,
        subscription_id=sub.id,
        starts_at=str(sub.starts_at),
        ends_at=str(sub.ends_at),
        type=sub.type,
    )
