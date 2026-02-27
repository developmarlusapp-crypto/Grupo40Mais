# PATH: app/routes/admin_users.py

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.db.session import get_db
from app.models.user import User
from app.schemas.admin import (
    AdminUsersListResponse,
    AdminUserListItem,
    AdminUserUpdateRequest,
    AdminUsersStatsResponse,
)
from app.utils.deps import get_current_admin

router = APIRouter(prefix="/admin/users", tags=["Admin - Users"])


@router.get("", response_model=AdminUsersListResponse)
def list_users(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
    q: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
):
    query = db.query(User).filter(User.deleted_at.is_(None))

    if q:
        like = f"%{q.strip()}%"
        query = query.filter((User.nome.like(like)) | (User.telefone.like(like)))

    total = query.with_entities(func.count(User.id)).scalar() or 0

    rows = (
        query.order_by(User.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    has_more = (offset + len(rows)) < int(total)

    return AdminUsersListResponse(
        items=[AdminUserListItem.model_validate(u) for u in rows],
        total=int(total),
        has_more=bool(has_more),
    )


@router.get("/stats", response_model=AdminUsersStatsResponse)
def users_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    total = db.query(func.count(User.id)).scalar() or 0
    deletados = db.query(func.count(User.id)).filter(User.deleted_at.is_not(None)).scalar() or 0

    ativos = (
        db.query(func.count(User.id))
        .filter(User.deleted_at.is_(None), User.conta_ativa == 1)
        .scalar()
        or 0
    )

    # ✅ AJUSTE: conta_ativa=0 => INATIVO (não “bloqueado”)
    inativos = (
        db.query(func.count(User.id))
        .filter(User.deleted_at.is_(None), User.conta_ativa == 0)
        .scalar()
        or 0
    )

    return AdminUsersStatsResponse(
        total=int(total),
        ativos=int(ativos),
        inativos=int(inativos),
        # ✅ compat (front antigo pode usar pausados)
        pausados=int(inativos),
        deletados=int(deletados),
    )


@router.patch("/{user_id}", response_model=AdminUserListItem)
def update_user(
    user_id: int,
    payload: AdminUserUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    if payload.conta_ativa is not None:
        user.conta_ativa = int(payload.conta_ativa)

    if payload.role is not None:
        role = payload.role.strip().upper()
        if role not in {"USER", "ADMIN"}:
            raise HTTPException(status_code=400, detail="Role inválida")
        user.role = role

    db.add(user)
    db.commit()
    db.refresh(user)
    return AdminUserListItem.model_validate(user)


@router.delete("/{user_id}")
def soft_delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    from datetime import datetime
    user.deleted_at = datetime.utcnow()

    db.add(user)
    db.commit()
    return {"status": "ok"}