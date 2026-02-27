# PATH: app/services/outbox_service.py

import json
from sqlalchemy.orm import Session

from app.models.event_outbox import EventOutbox


def enqueue_user_created(db: Session, user) -> None:
    """
    Enfileira evento de novo cadastro (com todos os campos do cadastro).
    Não faz request HTTP aqui.
    """
    created_at = getattr(user, "created_at", None)
    created_at_str = created_at.isoformat() if created_at else None

    payload = {
        "event": "user.created",
        "user": {
            "id": user.id,
            "nome": getattr(user, "nome", None),
            "telefone": getattr(user, "telefone", None),
            "email": getattr(user, "email", None),

            # ✅ TODOS OS CAMPOS DO CADASTRO
            "idade": getattr(user, "idade", None),
            "genero": getattr(user, "genero", None),
            "cidade": getattr(user, "cidade", None),

            # ✅ extras úteis do modelo (não atrapalham)
            "conta_ativa": getattr(user, "conta_ativa", None),
            "role": getattr(user, "role", None),

            "created_at": created_at_str,
        },
        "source": "grupo40",
    }

    row = EventOutbox(
        event_type="user.created",
        payload_json=json.dumps(payload, ensure_ascii=False),
        status="PENDING",
        attempts=0,
        last_error=None,
        next_retry_at=None,
        sent_at=None,
    )

    db.add(row)
    db.commit()        # ✅ garante persistência na tabela
    db.refresh(row)    # opcional