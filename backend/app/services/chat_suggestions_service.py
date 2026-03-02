## backend/app/services/chat_suggestions_service.py

from sqlalchemy.orm import Session
from app.models.chat_suggestion import ChatSuggestion


def get_suggestions(db: Session, type_: str):
    return (
        db.query(ChatSuggestion)
        .filter(
            ChatSuggestion.type == type_,
            ChatSuggestion.is_active == 1,
        )
        .order_by(ChatSuggestion.sort_order.asc(), ChatSuggestion.id.asc())
        .all()
    )