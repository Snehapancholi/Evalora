from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ConversationMessageCreate(BaseModel):
    speaker: Literal["customer", "agent", "system"]

    content: str = Field(
        min_length=1,
    )

    message_order: int = Field(
        ge=0,
    )

    sent_at: datetime | None = None


class ConversationCreate(BaseModel):
    
    organization_id: int = Field(gt=0)

    title: str = Field(
        min_length=1,
        max_length=200,
    )

    source: Literal["chat", "email", "call_transcript"]

    messages: list[ConversationMessageCreate] = Field(
        min_length=1,
    )


class ConversationMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    speaker: str
    content: str
    message_order: int
    sent_at: datetime | None


class ConversationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    organization_id: int
    title: str
    source: str
    status: str
    created_at: datetime


class ConversationDetailResponse(ConversationResponse):
    model_config = ConfigDict(from_attributes=True)
    messages: list[ConversationMessageResponse]
    