## app/schemas/chat_reactions.py

from pydantic import BaseModel


class ReactionSummary(BaseModel):
    emoji: str
    count: int
    reacted_by_me: bool


class ReactRequest(BaseModel):
    emoji: str