from io import BytesIO
from pypdf import PdfReader
from backend.app.services.embedding_service import (
    generate_document_embedding,
)

def clean_text(text: str) -> str:
    """Normalize extracted document text."""

    return " ".join(text.split())


def chunk_text(
    text: str,
    chunk_size: int = 1000,
    chunk_overlap: int = 150,
) -> list[str]:
    """Split document text into overlapping chunks."""

    text = clean_text(text)

    if not text:
        return []

    if chunk_size <= 0:
        raise ValueError("Chunk size must be greater than zero.")

    if chunk_overlap < 0 or chunk_overlap >= chunk_size:
        raise ValueError(
            "Chunk overlap must be non-negative and smaller than chunk size."
        )

    chunks = []
    start = 0

    while start < len(text):
        end = min(start + chunk_size, len(text))

        # Prefer ending at a word boundary.
        if end < len(text):
            boundary = text.rfind(" ", start, end)

            if boundary > start:
                end = boundary

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        if end >= len(text):
            break

        start = end - chunk_overlap

        # Move to the beginning of the next word.
        while start < len(text) and text[start] == " ":
            start += 1

    return chunks


def extract_text_from_pdf(file_content: bytes) -> str:
    """Extract text from an uploaded PDF."""

    pdf_file = BytesIO(file_content)
    reader = PdfReader(pdf_file)

    extracted_pages = []

    for page in reader.pages:
        page_text = page.extract_text()

        if page_text:
            extracted_pages.append(page_text)

    return clean_text(" ".join(extracted_pages))


def process_pdf_document(file_content: bytes) -> list[dict]:
    """Extract, chunk, and generate embeddings for a PDF."""

    extracted_text = extract_text_from_pdf(file_content)

    if not extracted_text:
        raise ValueError("The PDF contains no extractable text.")

    chunks = chunk_text(extracted_text)

    processed_chunks = []

    for index, chunk in enumerate(chunks):
        embedding = generate_document_embedding(chunk)

        processed_chunks.append({
            "chunk_index": index,
            "content": chunk,
            "embedding": embedding,
        })

    return processed_chunks