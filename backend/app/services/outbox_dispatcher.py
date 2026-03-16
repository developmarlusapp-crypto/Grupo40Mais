# PATH: app/services/outbox_dispatcher.py

from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Optional

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.db.session import SessionLocal
from app.models.event_outbox import EventOutbox


MAX_ATTEMPTS = 8


def _compute_backoff_seconds(attempts: int) -> int:
    # 1 -> 10s, 2 -> 30s, 3 -> 60s, 4 -> 2m, 5 -> 5m, 6 -> 10m, 7 -> 20m, 8 -> 40m
    table = [10, 30, 60, 120, 300, 600, 1200, 2400]
    idx = max(0, min(attempts - 1, len(table) - 1))
    return table[idx]


def _resolve_webhook(event_type: str) -> Optional[str]:
    if event_type == "user.created":
        webhook = (settings.N8N_WEBHOOK_USER_CREATED or "").strip()
        return webhook or None

    if event_type == "private_chat_invite.created":
        webhook = (settings.N8N_WEBHOOK_PRIVATE_CHAT_INVITE_CREATED or "").strip()
        return webhook or None

    return None


def dispatch_pending_events(db: Session, limit: int = 20) -> int:
    """
    Envia eventos PENDING para o webhook correto conforme o event_type.
    Retorna quantos eventos foram enviados com sucesso (SENT).
    """
    now = datetime.utcnow()

    rows = (
        db.query(EventOutbox)
        .filter(
            EventOutbox.status == "PENDING",
            EventOutbox.attempts < MAX_ATTEMPTS,
            (EventOutbox.next_retry_at.is_(None)) | (EventOutbox.next_retry_at <= now),
        )
        .order_by(EventOutbox.id.asc())
        .limit(limit)
        .all()
    )

    sent_count = 0

    for row in rows:
        webhook = _resolve_webhook(row.event_type)
        if not webhook:
            continue

        # “trava” simples: marca como PROCESSING pra evitar 2 loops pegarem o mesmo
        row.status = "PROCESSING"
        db.add(row)
        db.commit()
        db.refresh(row)

        try:
            payload = json.loads(row.payload_json)

            # timeout curto pra não travar loop
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(webhook, json=payload)

            if 200 <= resp.status_code < 300:
                row.status = "SENT"
                row.sent_at = datetime.utcnow()
                row.last_error = None
                row.next_retry_at = None
                db.add(row)
                db.commit()
                sent_count += 1
                continue

            # erro HTTP
            row.attempts = int(row.attempts or 0) + 1
            row.status = "PENDING"
            row.last_error = f"HTTP {resp.status_code}: {resp.text[:500]}"
            row.next_retry_at = datetime.utcnow() + timedelta(seconds=_compute_backoff_seconds(row.attempts))
            db.add(row)
            db.commit()

        except Exception as e:
            row.attempts = int(row.attempts or 0) + 1
            row.status = "PENDING"
            row.last_error = f"EXCEPTION: {str(e)[:500]}"
            row.next_retry_at = datetime.utcnow() + timedelta(seconds=_compute_backoff_seconds(row.attempts))
            db.add(row)
            db.commit()

    return sent_count


def run_dispatch_loop(poll_seconds: int = 5) -> None:
    """
    Loop simples (rodar em thread) para disparar eventos continuamente.
    """
    import time

    while True:
        try:
            db = SessionLocal()
            try:
                dispatch_pending_events(db, limit=30)
            finally:
                db.close()
        except Exception:
            # evita derrubar o processo
            pass

        time.sleep(poll_seconds)