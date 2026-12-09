from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.db.database import get_db
from backend.app.repositories.conversation_repository import (
    create_conversation,
    get_organization_conversations,
    get_organization_conversation,
    get_conversation_messages,
    delete_organization_conversation,
)
from backend.app.schemas.conversation import (
    ConversationCreate,
    ConversationResponse,
    ConversationDetailResponse,
)

router = APIRouter(
    prefix="/api/v1/conversations",
    tags=["Conversations"],
)


@router.post(
    "",
    response_model=ConversationDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_conversation(
    payload: ConversationCreate,
    db: Session = Depends(get_db),
):
    """Upload and save a customer support conversation."""

    conversation = create_conversation(
        db=db,
        organization_id=payload.organization_id,
        title=payload.title,
        source=payload.source,
        messages=[
            message.model_dump()
            for message in payload.messages
        ],
    )

    return {
        **{
            "id": conversation.id,
            "organization_id": conversation.organization_id,
            "title": conversation.title,
            "source": conversation.source,
            "status": conversation.status,
            "created_at": conversation.created_at,
        },
        "messages": get_conversation_messages(db, conversation.id),
    }
    
@router.get(
    "",
    response_model=list[ConversationResponse],
)
def list_conversations(
    organization_id: int,
    db: Session = Depends(get_db),
):
    """List conversations belonging to an organization."""

    return get_organization_conversations(
        db=db,
        organization_id=organization_id,
    )


@router.get(
    "/{conversation_id}",
    response_model=ConversationDetailResponse,
)
def get_conversation(
    conversation_id: int,
    organization_id: int,
    db: Session = Depends(get_db),
):
    """Retrieve one conversation with all its messages."""

    conversation = get_organization_conversation(
        db=db,
        organization_id=organization_id,
        conversation_id=conversation_id,
    )

    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    messages = get_conversation_messages(
        db=db,
        conversation_id=conversation.id,
    )

    return {
        "id": conversation.id,
        "organization_id": conversation.organization_id,
        "title": conversation.title,
        "source": conversation.source,
        "status": conversation.status,
        "created_at": conversation.created_at,
        "messages": messages,
    }
    
@router.delete("/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    organization_id: int,
    db: Session = Depends(get_db),
):
    """Delete a conversation belonging to an organization."""

    deleted = delete_organization_conversation(
        db=db,
        organization_id=organization_id,
        conversation_id=conversation_id,
    )

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    return {
        "message": "Conversation deleted successfully.",
        "conversation_id": conversation_id,
    }