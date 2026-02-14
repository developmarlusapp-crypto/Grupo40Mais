# PATH: app/routes/admin_settings.py

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.models.setting import Setting
from app.schemas.admin import AdminTrialSettingsResponse, AdminTrialSettingsUpdateRequest
from app.utils.deps import get_current_admin

router = APIRouter(prefix="/admin/settings", tags=["Admin - Settings"])


def _get(db: Session, key: str, default: str) -> str:
    row = db.query(Setting).filter(Setting.key == key).first()
    return row.value if row else default


def _set(db: Session, key: str, value: str):
    row = db.query(Setting).filter(Setting.key == key).first()
    if row:
        row.value = value
    else:
        row = Setting(key=key, value=value)
    db.add(row)
    db.commit()


@router.get("/trial", response_model=AdminTrialSettingsResponse)
def get_trial_settings(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    enabled = int(_get(db, "trial_enabled", "1"))
    days = int(_get(db, "trial_days", "7"))
    return AdminTrialSettingsResponse(trial_enabled=enabled, trial_days=days)


@router.put("/trial", response_model=AdminTrialSettingsResponse)
def update_trial_settings(
    payload: AdminTrialSettingsUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    _set(db, "trial_enabled", str(int(payload.trial_enabled)))
    _set(db, "trial_days", str(int(payload.trial_days)))
    return AdminTrialSettingsResponse(trial_enabled=int(payload.trial_enabled), trial_days=int(payload.trial_days))
