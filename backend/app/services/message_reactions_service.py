## app/services/message_reactions_service.py

from collections import defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.message_reaction import MessageReaction

ALLOWED_PRIMARY = ["❤️", "👍", "😂", "😮", "😢"]
ALLOWED_EXTRA = ["🙏", "🔥", "👏", "😍", "🤝", "🎉", "💯", "😡"]

ALLOWED_EMOJIS = set(ALLOWED_PRIMARY + ALLOWED_EXTRA)


def validate_emoji(emoji: str):
    if emoji not in ALLOWED_EMOJIS:
        raise ValueError("Emoji não permitido")


def toggle_reaction(db: Session, message_id: int, user_id: int, emoji: str):
    validate_emoji(emoji)

    # ✅ agora buscamos qualquer reação do usuário nessa mensagem (independente do emoji)
    existing_any = (
        db.query(MessageReaction)
        .filter(
            MessageReaction.message_id == message_id,
            MessageReaction.user_id == user_id,
        )
        .first()
    )

    # 1) Se já existe e é o mesmo emoji -> remove (toggle off)
    if existing_any and existing_any.emoji == emoji:
        db.delete(existing_any)
        db.commit()
        return

    # 2) Se já existe mas é outro emoji -> troca (remove antigo)
    if existing_any and existing_any.emoji != emoji:
        db.delete(existing_any)
        db.commit()

    # 3) Cria nova reação
    reaction = MessageReaction(
        message_id=message_id,
        user_id=user_id,
        emoji=emoji,
    )
    db.add(reaction)
    db.commit()


def get_reactions_summary(db: Session, message_ids: list[int], current_user_id: int):
    if not message_ids:
        return {}

    counts = (
        db.query(
            MessageReaction.message_id,
            MessageReaction.emoji,
            func.count().label("count"),
        )
        .filter(MessageReaction.message_id.in_(message_ids))
        .group_by(MessageReaction.message_id, MessageReaction.emoji)
        .all()
    )

    my_reactions = (
        db.query(MessageReaction.message_id, MessageReaction.emoji)
        .filter(
            MessageReaction.message_id.in_(message_ids),
            MessageReaction.user_id == current_user_id,
        )
        .all()
    )

    my_set = {(m_id, emoji) for (m_id, emoji) in my_reactions}

    result = defaultdict(list)

    for message_id, emoji, count in counts:
        result[message_id].append({
            "emoji": emoji,
            "count": int(count),
            "reacted_by_me": (message_id, emoji) in my_set,
        })

    return result