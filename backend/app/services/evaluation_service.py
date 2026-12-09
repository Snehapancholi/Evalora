
from sqlalchemy.orm import Session

from backend.app.repositories.conversation_repository import (
    get_organization_conversation,
    get_conversation_messages,
)

from backend.app.repositories.retrieval_repository import (
    search_similar_chunks,
)

from backend.app.repositories.evaluation_repository import (
    save_evaluation,
)

from backend.app.services.embedding_service import (
    generate_query_embedding,
)

from backend.app.services.llm_service import (
    evaluate_conversation,
)
from backend.app.schemas.evaluation import (
    ModelComparisonRequest,
    ModelComparisonResult,
    ModelComparisonResponse,
)


def evaluate_saved_conversation(
    db: Session,
    organization_id: int,
    conversation_id: int,
):
    """Evaluate a saved conversation and persist its result."""

    # Step 1: Retrieve the conversation
    conversation = get_organization_conversation(
        db=db,
        organization_id=organization_id,
        conversation_id=conversation_id,
    )

    if conversation is None:
        raise ValueError("Conversation not found.")

    # Step 2: Retrieve its messages
    messages = get_conversation_messages(
        db=db,
        conversation_id=conversation.id,
    )

    if not messages:
        raise ValueError("Conversation has no messages.")

    # Step 3: Convert messages into readable conversation text
    conversation_text = "\n".join(
        f"{message.speaker.capitalize()}: {message.content}"
        for message in messages
    )

    # Step 4: Generate an embedding for policy retrieval
    query_embedding = generate_query_embedding(
        conversation_text
    )

    # Step 5: Retrieve relevant policies from pgvector
    retrieved_chunks = search_similar_chunks(
        db=db,
        organization_id=organization_id,
        query_embedding=query_embedding,
        limit=5,
    )

    policy_chunks = [
        {
            "chunk_id": chunk.id,
            "section": "Not specified",
            "content": chunk.content,
        }
        for chunk, distance in retrieved_chunks
    ]

    # Step 6: Evaluate the conversation using the LLM
    evaluation_result = evaluate_conversation(
        conversation_text=conversation_text,
        policy_chunks=policy_chunks,
    )

    # Step 7: Save the evaluation result in PostgreSQL
    saved_evaluation = save_evaluation(
        db=db,
        organization_id=organization_id,
        conversation_id=conversation_id,
        evaluation_result=evaluation_result,
    )

    return saved_evaluation


def compare_saved_conversation(
    db: Session,
    organization_id: int,
    comparison_data: ModelComparisonRequest,
):
    """Compare two AI models using the same conversation and policy evidence."""

    if comparison_data.model_a == comparison_data.model_b:
        raise ValueError("Please select two different models.")

    # Retrieve the conversation
    conversation = get_organization_conversation(
        db=db,
        organization_id=organization_id,
        conversation_id=comparison_data.conversation_id,
    )

    if conversation is None:
        raise ValueError("Conversation not found.")

    # Retrieve conversation messages
    messages = get_conversation_messages(
        db=db,
        conversation_id=conversation.id,
    )

    if not messages:
        raise ValueError("Conversation has no messages.")

    # Convert messages into readable text
    conversation_text = "\n".join(
        f"{message.speaker.capitalize()}: {message.content}"
        for message in messages
    )

    # Retrieve policy evidence once for both models
    query_embedding = generate_query_embedding(conversation_text)

    retrieved_chunks = search_similar_chunks(
        db=db,
        organization_id=organization_id,
        query_embedding=query_embedding,
        limit=5,
    )

    policy_chunks = [
        {
            "chunk_id": chunk.id,
            "section": "Not specified",
            "content": chunk.content,
        }
        for chunk, distance in retrieved_chunks
    ]

    if not policy_chunks:
        raise ValueError("No relevant policy evidence was found.")

    # Evaluate using Model A
    result_a = evaluate_conversation(
        conversation_text=conversation_text,
        policy_chunks=policy_chunks,
        model_name=comparison_data.model_a,
    )

    # Evaluate using Model B
    result_b = evaluate_conversation(
        conversation_text=conversation_text,
        policy_chunks=policy_chunks,
        model_name=comparison_data.model_b,
    )

    # Calculate comparison metrics
    return ModelComparisonResponse(
        conversation_id=conversation.id,
        model_a=ModelComparisonResult(
            model_name=comparison_data.model_a,
            evaluation=result_a,
        ),
        model_b=ModelComparisonResult(
            model_name=comparison_data.model_b,
            evaluation=result_b,
        ),
        quality_score_difference=abs(
            result_a.quality_score - result_b.quality_score
        ),
        confidence_difference=round(
            abs(result_a.confidence - result_b.confidence),
            4,
        ),
        compliance_status_match=(
            result_a.compliance_status == result_b.compliance_status
        ),
        violation_count_difference=abs(
            len(result_a.violations) - len(result_b.violations)
        ),
    )


def evaluate_conversation_without_saving(
    db: Session,
    organization_id: int,
    conversation_id: int,
):
    """Evaluate a conversation without saving a normal evaluation record."""

    # Retrieve the conversation
    conversation = get_organization_conversation(
        db=db,
        organization_id=organization_id,
        conversation_id=conversation_id,
    )

    if conversation is None:
        raise ValueError("Conversation not found.")

    # Retrieve conversation messages
    messages = get_conversation_messages(
        db=db,
        conversation_id=conversation.id,
    )

    if not messages:
        raise ValueError("Conversation has no messages.")

    # Convert messages into readable text
    conversation_text = "\n".join(
        f"{message.speaker.capitalize()}: {message.content}"
        for message in messages
    )

    # Generate embedding
    query_embedding = generate_query_embedding(
        conversation_text
    )

    # Retrieve relevant policies
    retrieved_chunks = search_similar_chunks(
        db=db,
        organization_id=organization_id,
        query_embedding=query_embedding,
        limit=5,
    )

    policy_chunks = [
        {
            "chunk_id": chunk.id,
            "section": "Not specified",
            "content": chunk.content,
        }
        for chunk, distance in retrieved_chunks
    ]

    if not policy_chunks:
        raise ValueError("No relevant policy evidence was found.")

    # Run the existing AI evaluation engine
    return evaluate_conversation(
        conversation_text=conversation_text,
        policy_chunks=policy_chunks,
    )