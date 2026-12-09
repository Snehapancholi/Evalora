
from backend.app.db.database import SessionLocal
from backend.app.models import DocumentChunk, KnowledgeDocument
from backend.app.services.llm_service import evaluate_conversation


db = SessionLocal()

try:
    # Retrieve existing policy chunks for our demo organization
    chunks = (
        db.query(DocumentChunk)
        .join(
            KnowledgeDocument,
            DocumentChunk.document_id == KnowledgeDocument.id,
        )
        .filter(KnowledgeDocument.organization_id == 1)
        .order_by(DocumentChunk.chunk_index)
        .all()
    )

    policy_chunks = [
        {
            "chunk_id": chunk.id,
            "policy_section": "Not specified",
            "content": chunk.content,
        }
        for chunk in chunks
    ]

    conversation = """
        Customer: My product was delivered 10 days ago.
        Can I still return it?

        Agent: Yes, you can return the product within 30 days.
        """

    
    print("\nPOLICY EVIDENCE SENT TO MODEL:")

    for chunk in policy_chunks:
        print(f"\nChunk ID: {chunk['chunk_id']}")
        print(chunk["content"])
        result = evaluate_conversation(
            conversation_text=conversation,
            policy_chunks=policy_chunks,
        )

    print("\nEVALUATION RESULT:")
    print(result.model_dump_json(indent=2))

finally:
    db.close()
