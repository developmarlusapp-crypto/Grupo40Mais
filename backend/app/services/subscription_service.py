# PATH: app/services/subscription_service.py

from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.models.subscription import Subscription
from app.models.setting import Setting


def get_setting(db: Session, key: str) -> str | None:
    row = db.query(Setting).filter(Setting.key == key).first()
    return row.value if row else None


def create_trial_if_enabled(db: Session, user_id: int):
    trial_enabled = get_setting(db, "trial_enabled")
    trial_days = get_setting(db, "trial_days")

    if trial_enabled != "1":
        return

    days = int(trial_days or 7)
    now = datetime.utcnow()

    sub = Subscription(
        user_id=user_id,
        type="TRIAL",
        plan_id=None,
        starts_at=now,
        ends_at=now + timedelta(days=days),
        created_by_admin_id=None,
    )

    db.add(sub)
    db.commit()


def get_active_subscription(db: Session, user_id: int) -> Subscription | None:
    now = datetime.utcnow()
    return (
        db.query(Subscription)
        .filter(
            Subscription.user_id == user_id,
            Subscription.ends_at > now,
        )
        .order_by(Subscription.ends_at.desc())
        .first()
    )


def get_latest_subscription(db: Session, user_id: int) -> Subscription | None:
    return (
        db.query(Subscription)
        .filter(Subscription.user_id == user_id)
        .order_by(Subscription.ends_at.desc())
        .first()
    )
