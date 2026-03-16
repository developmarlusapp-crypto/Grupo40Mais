# PATH: app/routes/chat_private.py

from datetime import datetime
from pathlib import Path
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session, aliased

from app.config import settings
from app.db.session import get_db
from app.models.user import User
from app.models.message import Message
from app.models.private_chat_invite import PrivateChatInvite
from app.models.conversation_participant import ConversationParticipant
from app.models.conversation import Conversation
from app.schemas.chat_private import (
    PrivateInviteCreateRequest,
    PrivateInviteRespondRequest,
    PrivateInviteResponse,
    PrivateInvitesListResponse,
    PrivateConversationsListResponse,
    PrivateConversationListItem,
    PrivateMessageCreateRequest,
    PrivateMessageResponse,
    PrivateMessagesListResponse,
    ReplyPreview,
)
from app.utils.deps import get_current_active_user
from app.utils.chat_private import create_private_conversation, user_is_participant
from app.utils.moderation import is_blocked_between

from app.schemas.chat_suggestions import ChatSuggestionsResponse, ChatSuggestionItem
from app.services.chat_suggestions_service import get_suggestions

from app.schemas.chat_reactions import ReactRequest
from app.services.message_reactions_service import toggle_reaction, get_reactions_summary
from app.services.outbox_private_chat_events import enqueue_private_chat_invite_created
from fastapi import Form

router = APIRouter(prefix="/chat/private", tags=["Chat - Private"])


def _snippet(txt: str, max_len: int = 80) -> str:
    s = (txt or "").strip().replace("\n", " ")
    return (s[: max_len - 1] + "…") if len(s) > max_len else s


def _is_allowed_image(filename: str, content_type: str | None) -> bool:
    ct = (content_type or "").lower().strip()
    if ct in {"image/jpeg", "image/jpg", "image/png", "image/webp"}:
        return True

    ext = os.path.splitext(filename or "")[1].lower()
    return ext in {".jpg", ".jpeg", ".png", ".webp"}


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


@router.post("/invite", response_model=PrivateInviteResponse)
def create_invite(
    payload: PrivateInviteCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if payload.to_user_id == user.id:
        raise HTTPException(status_code=400, detail="Não é possível convidar a si mesmo")

    target = db.query(User).filter(User.id == payload.to_user_id, User.deleted_at.is_(None)).first()
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    if target.conta_ativa == 0:
        raise HTTPException(status_code=403, detail="Usuário está com conta pausada")

    if is_blocked_between(db, user.id, target.id):
        raise HTTPException(status_code=403, detail="Não é possível enviar convite para este usuário")

    existing_pending = (
        db.query(PrivateChatInvite)
        .filter(
            PrivateChatInvite.from_user_id == user.id,
            PrivateChatInvite.to_user_id == payload.to_user_id,
            PrivateChatInvite.status == "PENDING",
        )
        .first()
    )
    if existing_pending:
        raise HTTPException(status_code=409, detail="Já existe um convite pendente para este usuário")

    invite_message = (payload.invite_message or "").strip()
    if len(invite_message) > 240:
        raise HTTPException(status_code=400, detail="Mensagem do convite muito longa")

    inv = PrivateChatInvite(
        from_user_id=user.id,
        to_user_id=payload.to_user_id,
        status="PENDING",
        conversation_id=None,
        invite_message=invite_message,
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)

    # ✅ NOVO – enfileira evento para webhook/n8n/WhatsApp
    # Não quebra o fluxo do convite se o enqueue falhar
    try:
        enqueue_private_chat_invite_created(
            db=db,
            invite=inv,
            from_user=user,
            to_user=target,
        )
    except Exception:
        pass

    return PrivateInviteResponse(
        id=inv.id,
        from_user_id=inv.from_user_id,
        to_user_id=inv.to_user_id,
        status=inv.status,
        conversation_id=inv.conversation_id,
        invite_message=inv.invite_message or "",
        created_at=str(inv.created_at),
        responded_at=str(inv.responded_at) if inv.responded_at else None,
        from_user_nome=user.nome,
        from_user_foto_url=getattr(user, "foto_url", None),
        from_user_idade=getattr(user, "idade", None),
        from_user_cidade=getattr(user, "cidade", None),
    )


@router.get("/invites", response_model=PrivateInvitesListResponse)
def list_invites(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    received_rows = (
        db.query(PrivateChatInvite, User)
        .join(User, User.id == PrivateChatInvite.from_user_id)
        .filter(
            PrivateChatInvite.to_user_id == user.id,
            PrivateChatInvite.status == "PENDING",
            User.deleted_at.is_(None),
        )
        .order_by(PrivateChatInvite.id.desc())
        .all()
    )

    sent = (
        db.query(PrivateChatInvite)
        .filter(
            PrivateChatInvite.from_user_id == user.id,
            PrivateChatInvite.status == "PENDING",
        )
        .order_by(PrivateChatInvite.id.desc())
        .all()
    )

    received = [
        PrivateInviteResponse(
            id=inv.id,
            from_user_id=inv.from_user_id,
            to_user_id=inv.to_user_id,
            status=inv.status,
            conversation_id=inv.conversation_id,
            invite_message=inv.invite_message or "",
            created_at=str(inv.created_at),
            responded_at=str(inv.responded_at) if inv.responded_at else None,
            from_user_nome=u.nome,
            from_user_foto_url=getattr(u, "foto_url", None),
            from_user_idade=getattr(u, "idade", None),
            from_user_cidade=getattr(u, "cidade", None),
        )
        for (inv, u) in received_rows
    ]

    def to_resp_sent(inv: PrivateChatInvite) -> PrivateInviteResponse:
        return PrivateInviteResponse(
            id=inv.id,
            from_user_id=inv.from_user_id,
            to_user_id=inv.to_user_id,
            status=inv.status,
            conversation_id=inv.conversation_id,
            invite_message=inv.invite_message or "",
            created_at=str(inv.created_at),
            responded_at=str(inv.responded_at) if inv.responded_at else None,
        )

    return PrivateInvitesListResponse(
        received_pending=received,
        sent_pending=[to_resp_sent(i) for i in sent],
    )


@router.post("/invite/{invite_id}/respond", response_model=PrivateInviteResponse)
def respond_invite(
    invite_id: int,
    payload: PrivateInviteRespondRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    action = (payload.action or "").strip().upper()
    if action not in {"ACCEPT", "IGNORE"}:
        raise HTTPException(status_code=400, detail="Ação inválida. Use ACCEPT ou IGNORE")

    inv = db.query(PrivateChatInvite).filter(PrivateChatInvite.id == invite_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Convite não encontrado")

    if inv.to_user_id != user.id:
        raise HTTPException(status_code=403, detail="Você não pode responder este convite")

    if inv.status != "PENDING":
        raise HTTPException(status_code=409, detail="Convite já foi respondido")

    if is_blocked_between(db, inv.from_user_id, inv.to_user_id):
        raise HTTPException(status_code=403, detail="Não é possível aceitar este convite")

    if action == "IGNORE":
        inv.status = "IGNORED"
        inv.responded_at = datetime.utcnow()
        db.add(inv)
        db.commit()
        db.refresh(inv)

        return PrivateInviteResponse(
            id=inv.id,
            from_user_id=inv.from_user_id,
            to_user_id=inv.to_user_id,
            status=inv.status,
            conversation_id=inv.conversation_id,
            invite_message=inv.invite_message or "",
            created_at=str(inv.created_at),
            responded_at=str(inv.responded_at) if inv.responded_at else None,
        )

    convo = create_private_conversation(db, inv.from_user_id, inv.to_user_id)

    inv.status = "ACCEPTED"
    inv.conversation_id = convo.id
    inv.responded_at = datetime.utcnow()

    db.add(inv)
    db.commit()
    db.refresh(inv)

    return PrivateInviteResponse(
        id=inv.id,
        from_user_id=inv.from_user_id,
        to_user_id=inv.to_user_id,
        status=inv.status,
        conversation_id=inv.conversation_id,
        invite_message=inv.invite_message or "",
        created_at=str(inv.created_at),
        responded_at=str(inv.responded_at) if inv.responded_at else None,
    )


@router.get("/conversations", response_model=PrivateConversationsListResponse)
def list_private_conversations(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    rows = (
        db.query(ConversationParticipant.conversation_id)
        .filter(ConversationParticipant.user_id == user.id)
        .order_by(ConversationParticipant.conversation_id.desc())
        .all()
    )
    convo_ids = [r[0] for r in rows]
    if not convo_ids:
        return PrivateConversationsListResponse(items=[])

    items: list[PrivateConversationListItem] = []
    for convo_id in convo_ids:
        others = (
            db.query(
                User.id,
                User.nome,
                User.foto_url,
                User.idade,
                User.cidade,
            )
            .join(ConversationParticipant, ConversationParticipant.user_id == User.id)
            .filter(
                ConversationParticipant.conversation_id == convo_id,
                User.id != user.id,
                User.deleted_at.is_(None),
            )
            .all()
        )
        if others:
            other_id, other_nome, other_foto_url, other_idade, other_cidade = others[0]
            items.append(
                PrivateConversationListItem(
                    conversation_id=convo_id,
                    other_user_id=other_id,
                    other_user_nome=other_nome,
                    other_user_foto_url=other_foto_url,
                    other_user_idade=other_idade,
                    other_user_cidade=other_cidade,
                )
            )

    return PrivateConversationsListResponse(items=items)


@router.post("/{conversation_id}/messages", response_model=PrivateMessageResponse)
def send_private_message(
    conversation_id: int,
    payload: PrivateMessageCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if not user_is_participant(db, conversation_id=conversation_id, user_id=user.id):
        raise HTTPException(status_code=403, detail="Você não participa desta conversa")

    convo = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not convo or convo.type != "PRIVATE":
        raise HTTPException(status_code=403, detail="Upload e mensagens privadas só são permitidos em conversas privadas")

    other_ids = (
        db.query(ConversationParticipant.user_id)
        .filter(
            ConversationParticipant.conversation_id == conversation_id,
            ConversationParticipant.user_id != user.id,
        )
        .all()
    )
    other_user_id = other_ids[0][0] if other_ids else None
    if other_user_id and is_blocked_between(db, user.id, other_user_id):
        raise HTTPException(status_code=403, detail="Você não pode enviar mensagens para este usuário")

    content = (payload.content or "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Mensagem vazia")

    reply_to_id = payload.reply_to_message_id
    reply_preview = None

    if reply_to_id:
        reply_row = (
            db.query(Message, User.nome)
            .join(User, User.id == Message.sender_user_id)
            .filter(Message.id == reply_to_id)
            .first()
        )
        if not reply_row:
            raise HTTPException(status_code=400, detail="Mensagem de resposta não encontrada")

        rm, rm_sender_nome = reply_row
        if rm.conversation_id != conversation_id:
            raise HTTPException(status_code=400, detail="Mensagem de resposta não pertence a esta conversa")

        reply_preview = ReplyPreview(
            id=rm.id,
            sender_nome=rm_sender_nome,
            content_snippet=_snippet(rm.content),
        )

    msg = Message(
        conversation_id=conversation_id,
        sender_user_id=user.id,
        content=content,
        message_type="TEXT",
        reply_to_message_id=reply_to_id if reply_to_id else None,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    return PrivateMessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        sender_nome=user.nome,
        sender_foto_url=user.foto_url,
        sender_idade=user.idade,
        sender_cidade=user.cidade,
        content=msg.content,
        image_url=getattr(msg, "image_url", None),
        message_type=getattr(msg, "message_type", "TEXT"),
        audio_url=getattr(msg, "audio_url", None),
        audio_duration_ms=getattr(msg, "audio_duration_ms", None),
        created_at=str(msg.created_at),
        reply_to_message_id=msg.reply_to_message_id,
        reply_preview=reply_preview,
        reactions=[],
    )


@router.post("/{conversation_id}/audios", response_model=PrivateMessageResponse)
def upload_private_audio(
    conversation_id: int,
    file: UploadFile = File(...),
    duration_ms: int | None = Form(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if not user_is_participant(db, conversation_id=conversation_id, user_id=user.id):
        raise HTTPException(status_code=403, detail="Você não participa desta conversa")

    convo = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not convo or convo.type != "PRIVATE":
        raise HTTPException(status_code=403, detail="Upload de áudio permitido somente em chat privado")

    other_ids = (
        db.query(ConversationParticipant.user_id)
        .filter(
            ConversationParticipant.conversation_id == conversation_id,
            ConversationParticipant.user_id != user.id,
        )
        .all()
    )
    other_user_id = other_ids[0][0] if other_ids else None
    if other_user_id and is_blocked_between(db, user.id, other_user_id):
        raise HTTPException(status_code=403, detail="Você não pode enviar mensagens para este usuário")

    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="Arquivo inválido")

    if not _is_allowed_audio(file.filename, file.content_type):
        raise HTTPException(status_code=400, detail="Formato inválido. Envie WEBM/OGG/MP3/M4A/WAV")

    media_root = Path(settings.MEDIA_ROOT)
    target_dir = media_root / "private" / str(conversation_id) / "audio"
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
    audio_url = f"/media/private/{conversation_id}/audio/{safe_name}"

    msg = Message(
        conversation_id=conversation_id,
        sender_user_id=user.id,
        content="🎙 Áudio",
        message_type="AUDIO",
        audio_url=audio_url,
        audio_duration_ms=duration_ms,
        reply_to_message_id=None,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    return PrivateMessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        sender_nome=user.nome,
        sender_foto_url=user.foto_url,
        sender_idade=user.idade,
        sender_cidade=user.cidade,
        content=msg.content,
        image_url=getattr(msg, "image_url", None),
        message_type=getattr(msg, "message_type", "AUDIO"),
        audio_url=getattr(msg, "audio_url", None),
        audio_duration_ms=getattr(msg, "audio_duration_ms", None),
        created_at=str(msg.created_at),
        reply_to_message_id=msg.reply_to_message_id,
        reply_preview=None,
        reactions=[],
    )


@router.post("/{conversation_id}/messages/{message_id}/react")
def react_private_message(
    conversation_id: int,
    message_id: int,
    payload: ReactRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if not user_is_participant(db, conversation_id=conversation_id, user_id=user.id):
        raise HTTPException(status_code=403, detail="Você não participa desta conversa")

    msg = db.query(Message).filter(Message.id == message_id).first()
    if not msg or msg.conversation_id != conversation_id:
        raise HTTPException(status_code=404, detail="Mensagem não encontrada nesta conversa")

    try:
        toggle_reaction(db, message_id, user.id, payload.emoji)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {"ok": True}


@router.get("/{conversation_id}/messages", response_model=PrivateMessagesListResponse)
def list_private_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
    since_id: int | None = Query(default=None, ge=1),
    limit: int = Query(default=100, ge=1, le=200),
):
    if not user_is_participant(db, conversation_id=conversation_id, user_id=user.id):
        raise HTTPException(status_code=403, detail="Você não participa desta conversa")

    ReplyMsg = aliased(Message)
    ReplyUser = aliased(User)

    base_q = (
        db.query(
            Message,
            User.nome,
            User.foto_url,
            User.idade,
            User.cidade,
            ReplyMsg.id,
            ReplyUser.nome,
            ReplyMsg.content,
        )
        .join(User, User.id == Message.sender_user_id)
        .outerjoin(ReplyMsg, ReplyMsg.id == Message.reply_to_message_id)
        .outerjoin(ReplyUser, ReplyUser.id == ReplyMsg.sender_user_id)
        .filter(Message.conversation_id == conversation_id)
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

    items: list[PrivateMessageResponse] = []
    for (m, sender_nome, foto_url, idade, cidade, r_id, r_sender_nome, r_content) in rows:
        rp = None
        if r_id and r_sender_nome and r_content is not None:
            rp = ReplyPreview(
                id=int(r_id),
                sender_nome=str(r_sender_nome),
                content_snippet=_snippet(str(r_content)),
            )

        items.append(
            PrivateMessageResponse(
                id=m.id,
                conversation_id=m.conversation_id,
                sender_user_id=m.sender_user_id,
                sender_nome=sender_nome,
                sender_foto_url=foto_url,
                sender_idade=idade,
                sender_cidade=cidade,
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

    return PrivateMessagesListResponse(conversation_id=conversation_id, items=items)


@router.get("/suggestions", response_model=ChatSuggestionsResponse)
def list_private_suggestions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    suggestions = get_suggestions(db, "PRIVATE")

    return ChatSuggestionsResponse(
        items=[ChatSuggestionItem(id=s.id, text=s.text) for s in suggestions]
    )


@router.post("/{conversation_id}/messages-multipart", response_model=PrivateMessageResponse)
def send_private_message_multipart(
    conversation_id: int,
    content: str = Form(default=""),
    reply_to_message_id: int | None = Form(default=None),
    file: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if not user_is_participant(db, conversation_id=conversation_id, user_id=user.id):
        raise HTTPException(status_code=403, detail="Você não participa desta conversa")

    convo = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not convo or convo.type != "PRIVATE":
        raise HTTPException(status_code=403, detail="Mensagens privadas só são permitidas em conversas privadas")

    other_ids = (
        db.query(ConversationParticipant.user_id)
        .filter(
            ConversationParticipant.conversation_id == conversation_id,
            ConversationParticipant.user_id != user.id,
        )
        .all()
    )
    other_user_id = other_ids[0][0] if other_ids else None
    if other_user_id and is_blocked_between(db, user.id, other_user_id):
        raise HTTPException(status_code=403, detail="Você não pode enviar mensagens para este usuário")

    txt = (content or "").strip()

    if not txt and not file:
        raise HTTPException(status_code=400, detail="Mensagem vazia")

    reply_preview = None
    if reply_to_message_id:
        reply_row = (
            db.query(Message, User.nome)
            .join(User, User.id == Message.sender_user_id)
            .filter(Message.id == reply_to_message_id)
            .first()
        )
        if not reply_row:
            raise HTTPException(status_code=400, detail="Mensagem de resposta não encontrada")

        rm, rm_sender_nome = reply_row
        if rm.conversation_id != conversation_id:
            raise HTTPException(status_code=400, detail="Mensagem de resposta não pertence a esta conversa")

        reply_preview = ReplyPreview(
            id=rm.id,
            sender_nome=rm_sender_nome,
            content_snippet=_snippet(rm.content),
        )

    image_url = None
    if file:
        if not file.filename:
            raise HTTPException(status_code=400, detail="Arquivo inválido")

        if not _is_allowed_image(file.filename, file.content_type):
            raise HTTPException(status_code=400, detail="Formato inválido. Envie JPG, PNG ou WEBP")

        media_root = Path(settings.MEDIA_ROOT)
        target_dir = media_root / "private" / str(conversation_id)
        target_dir.mkdir(parents=True, exist_ok=True)

        ext = os.path.splitext(file.filename)[1].lower() or ".jpg"
        safe_name = f"{uuid.uuid4().hex}{ext}"
        abs_path = target_dir / safe_name

        data = file.file.read()
        if not data:
            raise HTTPException(status_code=400, detail="Arquivo vazio")

        max_bytes = 5 * 1024 * 1024
        if len(data) > max_bytes:
            raise HTTPException(status_code=400, detail="Imagem muito grande. Máximo 5MB")

        abs_path.write_bytes(data)
        image_url = f"/media/private/{conversation_id}/{safe_name}"

    final_content = txt if txt else "📷 Imagem"

    msg = Message(
        conversation_id=conversation_id,
        sender_user_id=user.id,
        content=final_content,
        image_url=image_url,
        message_type="IMAGE" if image_url else "TEXT",
        reply_to_message_id=reply_to_message_id if reply_to_message_id else None,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    return PrivateMessageResponse(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        sender_nome=user.nome,
        sender_foto_url=user.foto_url,
        sender_idade=user.idade,
        sender_cidade=user.cidade,
        content=msg.content,
        image_url=getattr(msg, "image_url", None),
        message_type=getattr(msg, "message_type", "TEXT"),
        audio_url=getattr(msg, "audio_url", None),
        audio_duration_ms=getattr(msg, "audio_duration_ms", None),
        created_at=str(msg.created_at),
        reply_to_message_id=msg.reply_to_message_id,
        reply_preview=reply_preview,
        reactions=[],
    )