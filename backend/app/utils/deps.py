# PATH: app/utils/deps.py

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.utils.security import decode_token
from app.services.subscription_service import get_active_subscription

bearer = HTTPBearer(auto_error=False)


def normalize_phone(phone: str) -> str:
    return "".join([c for c in phone if c.isdigit()])


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    """
    Usuário autenticado (mesmo que conta_ativa=0).
    Motivo: usuário inativo precisa conseguir logar para reativar/editar perfil.
    """
    if not creds:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        payload = decode_token(creds.credentials)
        sub = payload.get("sub")
        if not sub:
            raise HTTPException(status_code=401, detail="Invalid token")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(User).filter(User.id == int(sub), User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    # ✅ REMOVIDO: não bloquear conta_ativa aqui
    return user


def get_current_active_user(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    """
    Usuário que pode usar o APP (assinatura ativa + conta_ativa=1).
    """
    # ✅ bloqueia conta pausada/inativa aqui (onde faz sentido)
    if user.conta_ativa == 0:
        raise HTTPException(status_code=403, detail="Conta pausada")

    sub = get_active_subscription(db, user.id)
    if not sub:
        # ✅ 402 padronizado para o front
        raise HTTPException(
            status_code=402,
            detail={"message": "Assinatura expirada", "code": "SUBSCRIPTION_EXPIRED"},
        )
    return user


def get_current_admin(
    user: User = Depends(get_current_user),
) -> User:
    if user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Admin only")
    return user