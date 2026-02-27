# PATH: app/routes/me.py

from __future__ import annotations

from datetime import datetime
import base64
import re
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import settings
from app.db.session import get_db
from app.models.user import User
from app.schemas.subscription import MeSubscriptionResponse
from app.schemas.me import MeUpdateRequest, MeUpdateResponse
from app.services.subscription_service import get_active_subscription, get_latest_subscription
from app.utils.deps import get_current_user, normalize_phone  # ✅ normalize_phone

router = APIRouter(prefix="/me", tags=["Me"])


@router.get("/subscription", response_model=MeSubscriptionResponse)
def me_subscription(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    now = datetime.utcnow()

    active_sub = get_active_subscription(db, user.id)
    sub = active_sub or get_latest_subscription(db, user.id)

    if not sub:
        return MeSubscriptionResponse(active=False)

    remaining_seconds = int((sub.ends_at - now).total_seconds())
    if remaining_seconds < 0:
        remaining_seconds = 0

    remaining_days = remaining_seconds // 86400

    return MeSubscriptionResponse(
        active=(active_sub is not None),
        type=sub.type,
        starts_at=str(sub.starts_at),
        ends_at=str(sub.ends_at),
        remaining_seconds=remaining_seconds,
        remaining_days=remaining_days,
    )


def _save_base64_image(data_url: str, user_id: int) -> str:
    m = re.match(r"^data:image/(png|jpeg|jpg|webp);base64,(.+)$", data_url, re.IGNORECASE)
    if not m:
        raise HTTPException(status_code=400, detail="Foto inválida (base64 esperado)")

    ext = m.group(1).lower().replace("jpeg", "jpg")
    b64 = m.group(2)

    try:
        raw = base64.b64decode(b64)
    except Exception:
        raise HTTPException(status_code=400, detail="Foto inválida (base64)")

    media_root = Path(settings.MEDIA_ROOT)
    folder = media_root / "users" / str(user_id)
    folder.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}.{ext}"
    filepath = folder / filename
    filepath.write_bytes(raw)

    return f"/media/users/{user_id}/{filename}"


@router.patch("/profile", response_model=MeUpdateResponse)
def update_profile(
    payload: MeUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # ✅ Nome
    if payload.nome is not None:
        user.nome = payload.nome.strip()

    # ✅ Email (NOVO)
    if getattr(payload, "email", None) is not None:
        new_email = (payload.email or "").strip().lower()

        # validação simples (sem regex agressivo)
        if "@" not in new_email or "." not in new_email:
            raise HTTPException(status_code=400, detail="E-mail inválido")

        if getattr(user, "email", None) != new_email:
            exists = (
                db.query(User)
                .filter(User.email == new_email, User.deleted_at.is_(None), User.id != user.id)
                .first()
            )
            if exists:
                raise HTTPException(status_code=409, detail="E-mail já cadastrado")

            user.email = new_email

    # ✅ Idade
    if payload.idade is not None:
        user.idade = int(payload.idade)

    # ✅ Gênero
    if payload.genero is not None:
        g = payload.genero.strip().upper()
        if g not in {"MASCULINO", "FEMININO"}:
            raise HTTPException(status_code=400, detail="Gênero inválido")
        user.genero = g

    # ✅ Cidade
    if payload.cidade is not None:
        user.cidade = payload.cidade.strip()

    # ✅ Conta ativa
    if payload.conta_ativa is not None:
        user.conta_ativa = 1 if int(payload.conta_ativa) == 1 else 0

    # ✅ Telefone (login)
    if payload.telefone is not None:
        novo_tel = normalize_phone(payload.telefone)

        if len(novo_tel) < 8:
            raise HTTPException(status_code=400, detail="Telefone inválido")

        # se mudou, valida unique
        if novo_tel != user.telefone:
            exists = (
                db.query(User)
                .filter(User.telefone == novo_tel, User.deleted_at.is_(None), User.id != user.id)
                .first()
            )
            if exists:
                raise HTTPException(status_code=409, detail="Telefone já cadastrado")

            user.telefone = novo_tel

    # ✅ Foto
    if payload.foto_base64:
        user.foto_url = _save_base64_image(payload.foto_base64, user.id)

    db.add(user)
    db.commit()
    db.refresh(user)

    return MeUpdateResponse(
        ok=True,
        nome=user.nome,
        telefone=user.telefone,
        email=getattr(user, "email", None),  # ✅ NOVO
        idade=user.idade,
        genero=user.genero,
        foto_url=user.foto_url,
        cidade=user.cidade,
        conta_ativa=user.conta_ativa,
    )