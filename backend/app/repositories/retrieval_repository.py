
from sqlalchemy.orm import Session

from backend.app.models import DocumentChunk, KnowledgeDocument


def search_similar_chunks(
    db: Session,
    organization_id: int,
    query_embedding: list[float],
    limit: int = 5,
) -> list[tuple[DocumentChunk, float]]:
    """Retrieve the most relevant policy chunks using cosine distance."""

    distance = DocumentChunk.embedding.cosine_distance(
        query_embedding
    ).label("distance")

    results = (
        db.query(DocumentChunk, distance)
        .join(
            KnowledgeDocument,
            DocumentChunk.document_id == KnowledgeDocument.id,
        )
        .filter(
            KnowledgeDocument.organization_id == organization_id,
            DocumentChunk.embedding.is_not(None),
        )
        .order_by(distance)
        .limit(limit)
        .all()
    )

    return [
        (chunk, float(distance_value))
        for chunk, distance_value in results
    ]
