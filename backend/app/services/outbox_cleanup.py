# PATH: app/services/outbox_cleanup.py

from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.config import settings
from app.models.event_outbox import EventOutbox


def cleanup_outbox(db: Session) -> int:
    """
    Remove eventos antigos para não crescer infinito.
    Remove SENT e DEAD mais antigos que OUTBOX_RETENTION_DAYS.
    Retorna qtd deletada.
    """
    days = int(getattr(settings, "OUTBOX_RETENTION_DAYS", 30) or 30)
    cutoff = datetime.utcnow() - timedelta(days=days)

    q = (
        db.query(EventOutbox)
        .filter(
            (EventOutbox.status.in_(["SENT", "DEAD"])),
            (EventOutbox.created_at < cutoff),
        )
    )

    deleted = q.count()
    q.delete(synchronize_session=False)
    db.commit()
    return int(deleted)