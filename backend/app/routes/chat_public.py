# PATH: app/routes/chat_public.py

from pathlib import Path
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session, aliased

from app.config import settings
from app.db.session import get_db
from app.models.user import User
from app.models.message import Message
from app.schemas.chat import (
    PublicMessageCreateRequest,
    PublicMessageResponse,
    PublicMessagesListResponse,
    ReplyPreview,
)
from app.utils.deps import get_current_active_user
from app.utils.chat import get_or_create_public_conversation

from app.schemas.chat_suggestions import ChatSuggestionsResponse, ChatSuggestionItem
from app.services.chat_suggestions_service import get_suggestions

from app.schemas.chat_reactions import ReactRequest
from app.services.message_reactions_service import toggle_reaction, get_reactions_summary

router = APIRouter(prefix="/chat/public", tags=["Chat - Public"])


def _snippet(txt: str, max_len: int = 80) -> str:
    s = (txt or "").strip().replace("\n", " ")
    return (s[: max_len - 1] + "…") if len(s) > max_len else s


def _is_allowed_audio(filename: str, content_type: str | None) -> bool:
    ct = (content_type or "").lower().strip()
    if ct in {
        "audio/webm",
        "audio/ogg",
        "audio/mpeg",
        "audio/mp4",
        "audio/wav",
        "audio/x-wav",
    }:
        return True

    ext = os.path.splitext(filename or "")[1].lower()
    return ext in {".webm", ".ogg", ".mp3", ".m4a", ".wav"}


# ===============================
# TEXTO NORMAL (reply incluso)
# ===============================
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

    reply_to_id = payload.reply_to_message_id
    reply_preview = None

    if reply_to_id:
        reply_msg = (
            db.query(Message, User.nome)
            .join(User, User.id == Message.sender_user_id)
            .filter(Message.id == reply_to_id)
            .first()
        )
        if not reply_msg:
            raise HTTPException(status_code=400, detail="Mensagem de resposta não encontrada")

        rm, rm_sender_nome = reply_msg
        if rm.conversation_id != convo.id:
            raise HTTPException(status_code=400, detail="Mensagem de resposta não pertence a esta conversa")

        reply_preview = ReplyPreview(
            id=rm.id,
            sender_nome=rm_sender_nome,
            content_snippet=_snippet(rm.content),
        )

    msg = Message(
        conversation_id=convo.id,
        sender_user_id=user.id,
        content=content,
        message_type="TEXT",
        reply_to_message_id=reply_to_id if reply_to_id else None,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    return PublicMessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        sender_nome=user.nome,
        sender_foto_url=user.foto_url,
        content=msg.content,
        image_url=getattr(msg, "image_url", None),
        message_type=msg.message_type,
        audio_url=msg.audio_url,
        audio_duration_ms=msg.audio_duration_ms,
        created_at=str(msg.created_at),
        reply_to_message_id=msg.reply_to_message_id,
        reply_preview=reply_preview,
        reactions=[],
    )


# ===============================
# 🔥 NOVO: ENVIO DE ÁUDIO
# ===============================
@router.post("/audios", response_model=PublicMessageResponse)
def upload_public_audio(
    file: UploadFile = File(...),
    duration_ms: int | None = Form(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if user.conta_ativa == 0:
        raise HTTPException(status_code=403, detail="Conta pausada")

    convo = get_or_create_public_conversation(db)

    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="Arquivo inválido")

    if not _is_allowed_audio(file.filename, file.content_type):
        raise HTTPException(status_code=400, detail="Formato inválido. Envie WEBM/OGG/MP3/M4A/WAV")

    media_root = Path(settings.MEDIA_ROOT)
    target_dir = media_root / "public" / "audio"
    target_dir.mkdir(parents=True, exist_ok=True)

    ext = os.path.splitext(file.filename)[1].lower() or ".webm"
    safe_name = f"{uuid.uuid4().hex}{ext}"
    abs_path = target_dir / safe_name

    data = file.file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Arquivo vazio")

    max_bytes = 2 * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status_code=400, detail="Áudio muito grande. Máximo 2MB")

    abs_path.write_bytes(data)

    audio_url = f"/media/public/audio/{safe_name}"

    msg = Message(
        conversation_id=convo.id,
        sender_user_id=user.id,
        content="🎙 Áudio",
        message_type="AUDIO",
        audio_url=audio_url,
        audio_duration_ms=duration_ms,
    )

    db.add(msg)
    db.commit()
    db.refresh(msg)

    return PublicMessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        sender_nome=user.nome,
        sender_foto_url=user.foto_url,
        content=msg.content,
        image_url=getattr(msg, "image_url", None),
        message_type=msg.message_type,
        audio_url=msg.audio_url,
        audio_duration_ms=msg.audio_duration_ms,
        created_at=str(msg.created_at),
        reply_to_message_id=None,
        reply_preview=None,
        reactions=[],
    )


# ===============================
# REACTIONS
# ===============================
@router.post("/messages/{message_id}/react")
def react_public_message(
    message_id: int,
    payload: ReactRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    convo = get_or_create_public_conversation(db)

    msg = db.query(Message).filter(Message.id == message_id).first()
    if not msg or msg.conversation_id != convo.id:
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")

    try:
        toggle_reaction(db, message_id, user.id, payload.emoji)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {"ok": True}


# ===============================
# LISTAGEM (reply + reactions)
# ===============================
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

    ReplyMsg = aliased(Message)
    ReplyUser = aliased(User)

    base_q = (
        db.query(
            Message,
            User.nome,
            User.foto_url,
            ReplyMsg.id,
            ReplyUser.nome,
            ReplyMsg.content,
        )
        .join(User, User.id == Message.sender_user_id)
        .outerjoin(ReplyMsg, ReplyMsg.id == Message.reply_to_message_id)
        .outerjoin(ReplyUser, ReplyUser.id == ReplyMsg.sender_user_id)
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

    message_ids = [m.id for (m, *_rest) in rows]
    reactions_map = get_reactions_summary(db, message_ids, user.id)

    items: list[PublicMessageResponse] = []
    for (m, sender_nome, foto_url, r_id, r_sender_nome, r_content) in rows:
        rp = None
        if r_id and r_sender_nome and r_content is not None:
            rp = ReplyPreview(
                id=int(r_id),
                sender_nome=str(r_sender_nome),
                content_snippet=_snippet(str(r_content)),
            )

        items.append(
            PublicMessageResponse(
                id=m.id,
                conversation_id=m.conversation_id,
                sender_user_id=m.sender_user_id,
                sender_nome=sender_nome,
                sender_foto_url=foto_url,
                content=m.content,
                image_url=getattr(m, "image_url", None),
                message_type=getattr(m, "message_type", "TEXT"),
                audio_url=getattr(m, "audio_url", None),
                audio_duration_ms=getattr(m, "audio_duration_ms", None),
                created_at=str(m.created_at),
                reply_to_message_id=m.reply_to_message_id,
                reply_preview=rp,
                reactions=reactions_map.get(m.id, []),
            )
        )

    return PublicMessagesListResponse(conversation_id=convo.id, items=items)


# ===============================
# SUGGESTIONS
# ===============================
@router.get("/suggestions", response_model=ChatSuggestionsResponse)
def list_public_suggestions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    suggestions = get_suggestions(db, "PUBLIC")
    return ChatSuggestionsResponse(
        items=[ChatSuggestionItem(id=s.id, text=s.text) for s in suggestions]
    )