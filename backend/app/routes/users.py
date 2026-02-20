# PATH: app/routes/users.py

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, exists, and_

from app.db.session import get_db
from app.models.user import User
from app.models.block import Block
from app.schemas.user import MembersBrowseResponse, MembersBrowseItem, LatestUserResponse
from app.utils.deps import get_current_active_user

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/browse", response_model=MembersBrowseResponse)
def browse_members(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
    genero: str | None = Query(default=None, description="MASCULINO | FEMININO"),
    limit: int = Query(default=24, ge=1, le=60),
    offset: int = Query(default=0, ge=0),
):
    # Base: só ativos e não deletados, e não listar a si mesmo
    query = db.query(User).filter(
        User.deleted_at.is_(None),
        User.conta_ativa == 1,
        User.id != user.id,
    )

    # Filtro por gênero (opcional)
    if genero:
        g = genero.strip().upper()
        if g not in {"MASCULINO", "FEMININO"}:
            raise HTTPException(status_code=400, detail="Gênero inválido")
        query = query.filter(User.genero == g)

    # Excluir bloqueios (2 vias):
    # 1) eu bloqueei a pessoa
    blocked_by_me = exists().where(
        and_(Block.blocker_user_id == user.id, Block.blocked_user_id == User.id)
    )

    # 2) a pessoa me bloqueou
    blocked_me = exists().where(
        and_(Block.blocker_user_id == User.id, Block.blocked_user_id == user.id)
    )

    query = query.filter(~blocked_by_me, ~blocked_me)

    # total real (sem limit/offset)
    total = query.with_entities(func.count(User.id)).scalar() or 0

    rows = (
        query.order_by(User.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    has_more = (offset + len(rows)) < int(total)

    return MembersBrowseResponse(
        items=[MembersBrowseItem.model_validate(u) for u in rows],
        total=int(total),
        has_more=bool(has_more),
    )


@router.get("/latest", response_model=LatestUserResponse | None)
def latest_user(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """
    Retorna o último usuário cadastrado (para exibir tarja de "Novo registro").
    Regras:
      - só conta ativa
      - não deletado
      - não admin
      - não eu mesmo
      - respeita bloqueios 2 vias
    """
    query = db.query(User).filter(
        User.deleted_at.is_(None),
        User.conta_ativa == 1,
        User.role != "ADMIN",
        User.id != user.id,
    )

    blocked_by_me = exists().where(
        and_(Block.blocker_user_id == user.id, Block.blocked_user_id == User.id)
    )
    blocked_me = exists().where(
        and_(Block.blocker_user_id == User.id, Block.blocked_user_id == user.id)
    )
    query = query.filter(~blocked_by_me, ~blocked_me)

    row = query.order_by(User.id.desc()).first()
    if not row:
        return None

    return LatestUserResponse.model_validate(row)