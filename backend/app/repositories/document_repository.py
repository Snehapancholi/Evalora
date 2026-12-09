
from sqlalchemy.orm import Session

from backend.app.models import DocumentChunk, KnowledgeDocument


def save_document_with_chunks(
    db: Session,
    organization_id: int,
    uploaded_by: int,
    title: str,
    original_filename: str,
    file_type: str,
    storage_path: str,
    chunks: list[dict],
) -> KnowledgeDocument:
    """Save a knowledge document and its chunks in one transaction."""

    document = KnowledgeDocument(
        organization_id=organization_id,
        uploaded_by=uploaded_by,
        title=title,
        original_filename=original_filename,
        file_type=file_type,
        storage_path=storage_path,
        status="processed",
    )

    try:
        db.add(document)
        db.flush()

        document_chunks = [
            DocumentChunk(
                document_id=document.id,
                chunk_index=chunk["chunk_index"],
                content=chunk["content"],
                embedding=chunk["embedding"],
            )
            for chunk in chunks
        ]

        db.add_all(document_chunks)
        db.commit()
        db.refresh(document)

        return document

    except Exception:
        db.rollback()
        raise

def get_organization_documents(
    db: Session,
    organization_id: int,
) -> list[KnowledgeDocument]:
    """Retrieve all knowledge documents for an organization."""

    return (
        db.query(KnowledgeDocument)
        .filter(
            KnowledgeDocument.organization_id == organization_id
        )
        .order_by(KnowledgeDocument.created_at.desc())
        .all()
    )
    
    
def get_organization_document(
    db: Session,
    organization_id: int,
    document_id: int,
) -> KnowledgeDocument | None:
    """Retrieve a specific document belonging to an organization."""

    return (
        db.query(KnowledgeDocument)
        .filter(
            KnowledgeDocument.id == document_id,
            KnowledgeDocument.organization_id == organization_id,
        )
        .first()
    )
    
def delete_organization_document(
    db: Session,
    organization_id: int,
    document_id: int,
) -> str | None:
    """Delete a document and return its storage path."""

    document = get_organization_document(
        db=db,
        organization_id=organization_id,
        document_id=document_id,
    )

    if not document:
        return None

    storage_path = document.storage_path

    try:
        db.delete(document)
        db.commit()
        return storage_path

    except Exception:
        db.rollback()
        raise