## app/routes/presence.py

from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.utils.deps import get_current_active_user

router = APIRouter(prefix="/presence", tags=["Presence"])

ONLINE_WINDOW_SECONDS = 90  # 🔒 janela segura


@router.post("/ping")
def presence_ping(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    user.last_seen_at = datetime.utcnow()
    db.add(user)
    db.commit()
    return {"status": "ok"}


@router.get("/users")
def presence_users(
    ids: str = Query(..., description="Lista de IDs separados por vírgula"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    id_list = [int(i) for i in ids.split(",") if i.strip().isdigit()]
    if not id_list:
        return {"items": []}

    rows = (
        db.query(User.id, User.last_seen_at)
        .filter(User.id.in_(id_list))
        .all()
    )

    now = datetime.utcnow()

    items = []
    for user_id, last_seen in rows:
        online = False
        if last_seen:
            delta = now - last_seen
            online = delta <= timedelta(seconds=ONLINE_WINDOW_SECONDS)

        items.append(
            {
                "id": user_id,
                "online": online,
                "last_seen_at": str(last_seen) if last_seen else None,
            }
        )

    return {"items": items}