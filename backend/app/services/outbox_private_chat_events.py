# PATH: app/services/outbox_private_chat_events.py

import json
from sqlalchemy.orm import Session

from app.models.event_outbox import EventOutbox
from app.models.user import User
from app.models.private_chat_invite import PrivateChatInvite


def enqueue_private_chat_invite_created(
    db: Session,
    invite: PrivateChatInvite,
    from_user: User,
    to_user: User,
) -> None:
    """
    Enfileira evento de convite privado criado.
    Não faz request HTTP aqui.
    """

    payload = {
        "event": "private_chat_invite.created",
        "invite": {
            "id": invite.id,
            "status": invite.status,
            "invite_message": invite.invite_message,
            "created_at": invite.created_at.isoformat() if invite.created_at else None,
        },
        "from_user": {
            "id": from_user.id,
            "nome": getattr(from_user, "nome", None),
            "telefone": getattr(from_user, "telefone", None),
            "email": getattr(from_user, "email", None),
            "idade": getattr(from_user, "idade", None),
            "cidade": getattr(from_user, "cidade", None),
            "genero": getattr(from_user, "genero", None),
            "foto_url": getattr(from_user, "foto_url", None),
        },
        "to_user": {
            "id": to_user.id,
            "nome": getattr(to_user, "nome", None),
            "telefone": getattr(to_user, "telefone", None),
            "email": getattr(to_user, "email", None),
            "idade": getattr(to_user, "idade", None),
            "cidade": getattr(to_user, "cidade", None),
            "genero": getattr(to_user, "genero", None),
            "foto_url": getattr(to_user, "foto_url", None),
        },
        "source": "grupo40",
    }

    row = EventOutbox(
        event_type="private_chat_invite.created",
        payload_json=json.dumps(payload, ensure_ascii=False),
        status="PENDING",
        attempts=0,
        last_error=None,
        next_retry_at=None,
        sent_at=None,
    )

    db.add(row)
    db.commit()
    db.refresh(row)