# PATH: app/routes/blocks.py

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.block import Block
from app.models.user import User
from app.schemas.moderation import BlockResponse, BlocksListResponse
from app.utils.deps import get_current_active_user

router = APIRouter(prefix="/blocks", tags=["Blocks"])


@router.post("/{target_user_id}", response_model=BlockResponse)
def block_user(
    target_user_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if target_user_id == user.id:
        raise HTTPException(status_code=400, detail="Não é possível bloquear a si mesmo")

    target = db.query(User).filter(User.id == target_user_id, User.deleted_at.is_(None)).first()
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    existing = (
        db.query(Block)
        .filter(Block.blocker_user_id == user.id, Block.blocked_user_id == target_user_id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Usuário já está bloqueado")

    b = Block(blocker_user_id=user.id, blocked_user_id=target_user_id)
    db.add(b)
    db.commit()
    db.refresh(b)

    return BlockResponse(
        id=b.id,
        blocker_user_id=b.blocker_user_id,
        blocked_user_id=b.blocked_user_id,
        blocked_user_nome=target.nome,  # ✅ NOVO
        blocked_user_foto_url=target.foto_url,  # ✅ NOVO
        created_at=str(b.created_at),
    )


@router.delete("/{target_user_id}")
def unblock_user(
    target_user_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    row = (
        db.query(Block)
        .filter(Block.blocker_user_id == user.id, Block.blocked_user_id == target_user_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Bloqueio não encontrado")

    db.delete(row)
    db.commit()
    return {"status": "ok"}


@router.get("", response_model=BlocksListResponse)
def list_blocks(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    # ✅ join para trazer nome/foto do bloqueado
    rows = (
        db.query(Block, User.nome, User.foto_url)
        .join(User, User.id == Block.blocked_user_id)
        .filter(Block.blocker_user_id == user.id)
        .order_by(Block.id.desc())
        .all()
    )

    items = [
        BlockResponse(
            id=b.id,
            blocker_user_id=b.blocker_user_id,
            blocked_user_id=b.blocked_user_id,
            blocked_user_nome=blocked_nome,  # ✅ NOVO
            blocked_user_foto_url=blocked_foto_url,  # ✅ NOVO
            created_at=str(b.created_at),
        )
        for (b, blocked_nome, blocked_foto_url) in rows
    ]
    return BlocksListResponse(items=items)
