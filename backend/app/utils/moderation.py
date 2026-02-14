# PATH: app/utils/moderation.py
from sqlalchemy.orm import Session

from app.models.block import Block


def is_blocked_between(db: Session, user_a_id: int, user_b_id: int) -> bool:
    """
    Retorna True se existe bloqueio em qualquer direção:
    A bloqueou B OU B bloqueou A
    """
    row = (
        db.query(Block)
        .filter(
            ((Block.blocker_user_id == user_a_id) & (Block.blocked_user_id == user_b_id))
            | ((Block.blocker_user_id == user_b_id) & (Block.blocked_user_id == user_a_id))
        )
        .first()
    )
    return row is not None
