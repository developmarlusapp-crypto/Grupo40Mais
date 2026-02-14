# PATH: app/utils/chat_private.py
from sqlalchemy.orm import Session

from app.models.conversation import Conversation
from app.models.conversation_participant import ConversationParticipant


def create_private_conversation(db: Session, user_a_id: int, user_b_id: int) -> Conversation:
    """
    Cria conversation PRIVATE + 2 participantes.
    """
    convo = Conversation(type="PRIVATE")
    db.add(convo)
    db.commit()
    db.refresh(convo)

    db.add(ConversationParticipant(conversation_id=convo.id, user_id=user_a_id))
    db.add(ConversationParticipant(conversation_id=convo.id, user_id=user_b_id))
    db.commit()

    return convo


def user_is_participant(db: Session, conversation_id: int, user_id: int) -> bool:
    row = (
        db.query(ConversationParticipant)
        .filter(
            ConversationParticipant.conversation_id == conversation_id,
            ConversationParticipant.user_id == user_id,
        )
        .first()
    )
    return row is not None
