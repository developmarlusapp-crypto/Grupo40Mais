# app/utils/chat.py
from sqlalchemy.orm import Session

from app.models.conversation import Conversation


def get_or_create_public_conversation(db: Session) -> Conversation:
    convo = db.query(Conversation).filter(Conversation.type == "PUBLIC").first()
    if convo:
        return convo

    convo = Conversation(type="PUBLIC")
    db.add(convo)
    db.commit()
    db.refresh(convo)
    return convo
