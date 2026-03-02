## backend/app/schemas/chat_suggestions.py

from pydantic import BaseModel


class ChatSuggestionItem(BaseModel):
    id: int
    text: str


class ChatSuggestionsResponse(BaseModel):
    items: list[ChatSuggestionItem]