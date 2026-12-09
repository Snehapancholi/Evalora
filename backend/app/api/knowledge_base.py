
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from backend.app.db.database import get_db
from backend.app.repositories.document_repository import (
    save_document_with_chunks,
)
from backend.app.services.document_service import process_pdf_document
from backend.app.services.storage_service import save_uploaded_file
from backend.app.repositories.document_repository import (
    get_organization_documents,
    save_document_with_chunks,
)
from backend.app.repositories.document_repository import (
    get_organization_document,
    get_organization_documents,
    save_document_with_chunks,
)
from backend.app.repositories.document_repository import (
    delete_organization_document,
    get_organization_document,
    get_organization_documents,
    save_document_with_chunks,
)




router = APIRouter(
    prefix="/api/v1/knowledge-base",
    tags=["Knowledge Base"],
)


@router.post("/documents")
async def upload_knowledge_document(
    file: UploadFile = File(...),
    organization_id: int = Form(...),
    uploaded_by: int = Form(...),
    title: str | None = Form(default=None),
    db: Session = Depends(get_db),
):
    """Upload, process, and store a PDF knowledge document."""

    if not file.filename or Path(file.filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported.",
        )

    file_content = await file.read()

    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty.",
        )

    if len(file_content) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="File size cannot exceed 10 MB.",
        )

    storage_path = None

    try:
        storage_path = save_uploaded_file(
            file_content=file_content,
            original_filename=file.filename,
        )

        processed_chunks = process_pdf_document(file_content)

        document = save_document_with_chunks(
            db=db,
            organization_id=organization_id,
            uploaded_by=uploaded_by,
            title=title or Path(file.filename).stem,
            original_filename=file.filename,
            file_type="pdf",
            storage_path=storage_path,
            chunks=processed_chunks,
        )

        return {
            "message": "Knowledge document uploaded and processed successfully.",
            "document_id": document.id,
            "title": document.title,
            "status": document.status,
            "chunks_created": len(processed_chunks),
        }

    except ValueError as exc:
        db.rollback()

        if storage_path:
            Path(storage_path).unlink(missing_ok=True)

        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        db.rollback()

        if storage_path:
            Path(storage_path).unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="The document could not be processed.",
        ) from exc


@router.get("/documents")
def list_knowledge_documents(
    organization_id: int,
    db: Session = Depends(get_db),
):
    """List all knowledge documents for an organization."""

    documents = get_organization_documents(
        db=db,
        organization_id=organization_id,
    )

    return {
        "total": len(documents),
        "documents": [
            {
                "id": document.id,
                "title": document.title,
                "original_filename": document.original_filename,
                "file_type": document.file_type,
                "status": document.status,
                "created_at": document.created_at,
            }
            for document in documents
        ],
    }
    
    
@router.get("/documents/{document_id}")
def get_knowledge_document(
    document_id: int,
    organization_id: int,
    db: Session = Depends(get_db),
):
    """Retrieve a specific knowledge document."""

    document = get_organization_document(
        db=db,
        organization_id=organization_id,
        document_id=document_id,
    )

    if not document:
        raise HTTPException(
            status_code=404,
            detail="Knowledge document not found.",
        )

    return {
        "id": document.id,
        "organization_id": document.organization_id,
        "title": document.title,
        "original_filename": document.original_filename,
        "file_type": document.file_type,
        "storage_path": document.storage_path,
        "status": document.status,
        "uploaded_by": document.uploaded_by,
        "created_at": document.created_at,
        "updated_at": document.updated_at,
    }
    
@router.delete("/documents/{document_id}")
def delete_knowledge_document(
    document_id: int,
    organization_id: int,
    db: Session = Depends(get_db),
):
    """Delete a knowledge document and its stored PDF."""

    storage_path = delete_organization_document(
        db=db,
        organization_id=organization_id,
        document_id=document_id,
    )

    if not storage_path:
        raise HTTPException(
            status_code=404,
            detail="Knowledge document not found.",
        )

    Path(storage_path).unlink(missing_ok=True)

    return {
        "message": "Knowledge document deleted successfully.",
        "document_id": document_id,
    }