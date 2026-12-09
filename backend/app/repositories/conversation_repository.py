from sqlalchemy.orm import Session

from backend.app.models import Conversation, ConversationMessage


def create_conversation(
    db: Session,
    organization_id: int,
    title: str,
    source: str,
    messages: list[dict],
) -> Conversation:
    """Create a conversation and its messages in one transaction."""

    conversation = Conversation(
        organization_id=organization_id,
        title=title,
        source=source,
        status="pending",
    )

    try:
        db.add(conversation)
        db.flush()

        conversation_messages = [
            ConversationMessage(
                conversation_id=conversation.id,
                speaker=message["speaker"],
                content=message["content"],
                message_order=message["message_order"],
                sent_at=message.get("sent_at"),
            )
            for message in messages
        ]

        db.add_all(conversation_messages)
        db.commit()
        db.refresh(conversation)

        return conversation

    except Exception:
        db.rollback()
        raise
    
def get_organization_conversations(
    db: Session,
    organization_id: int,
) -> list[Conversation]:
    """Get all conversations belonging to an organization."""

    return (
        db.query(Conversation)
        .filter(Conversation.organization_id == organization_id)
        .order_by(Conversation.created_at.desc())
        .all()
    )


def get_organization_conversation(
    db: Session,
    organization_id: int,
    conversation_id: int,
) -> Conversation | None:
    """Get one conversation belonging to an organization."""

    return (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.organization_id == organization_id,
        )
        .first()
    )
    
    
def get_conversation_messages(
    db: Session,
    conversation_id: int,
) -> list[ConversationMessage]:
    """Get all messages in their original order."""

    return (
        db.query(ConversationMessage)
        .filter(ConversationMessage.conversation_id == conversation_id)
        .order_by(ConversationMessage.message_order.asc())
        .all()
    )


def delete_organization_conversation(
    db: Session,
    organization_id: int,
    conversation_id: int,
) -> bool:
    """Delete a conversation belonging to an organization."""

    conversation = get_organization_conversation(
        db,
        organization_id,
        conversation_id,
    )

    if conversation is None:
        return False

    try:
        db.delete(conversation)
        db.commit()
        return True

    except Exception:
        db.rollback()
        raise