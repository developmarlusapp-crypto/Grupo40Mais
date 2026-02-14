# PATH: app/routes/chat_public.py

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.models.message import Message
from app.schemas.chat import (
    PublicMessageCreateRequest,
    PublicMessageResponse,
    PublicMessagesListResponse,
)
from app.utils.deps import get_current_active_user
from app.utils.chat import get_or_create_public_conversation

router = APIRouter(prefix="/chat/public", tags=["Chat - Public"])


@router.post("/messages", response_model=PublicMessageResponse)
def send_public_message(
    payload: PublicMessageCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if user.conta_ativa == 0:
        raise HTTPException(status_code=403, detail="Conta pausada")

    convo = get_or_create_public_conversation(db)

    content = (payload.content or "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Mensagem vazia")

    msg = Message(
        conversation_id=convo.id,
        sender_user_id=user.id,
        content=content,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    return PublicMessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        sender_nome=user.nome,
        sender_foto_url=user.foto_url,  # ✅ NOVO
        content=msg.content,
        created_at=str(msg.created_at),
    )


@router.get("/messages", response_model=PublicMessagesListResponse)
def list_public_messages(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
    since_id: int | None = Query(default=None, ge=1),
    limit: int = Query(default=100, ge=1, le=200),
):
    if user.conta_ativa == 0:
        raise HTTPException(status_code=403, detail="Conta pausada")

    convo = get_or_create_public_conversation(db)

    # ✅ agora pega nome + foto_url
    base_q = (
        db.query(Message, User.nome, User.foto_url)
        .join(User, User.id == Message.sender_user_id)
        .filter(Message.conversation_id == convo.id)
    )

    if since_id is not None:
        rows = (
            base_q.filter(Message.id > since_id)
            .order_by(Message.id.asc())
            .limit(limit)
            .all()
        )
    else:
        rows_desc = (
            base_q.order_by(Message.id.desc())
            .limit(limit)
            .all()
        )
        rows = list(reversed(rows_desc))

    items = [
        PublicMessageResponse(
            id=m.id,
            conversation_id=m.conversation_id,
            sender_user_id=m.sender_user_id,
            sender_nome=sender_nome,
            sender_foto_url=foto_url,  # ✅ NOVO
            content=m.content,
            created_at=str(m.created_at),
        )
        for (m, sender_nome, foto_url) in rows
    ]

    return PublicMessagesListResponse(conversation_id=convo.id, items=items)
