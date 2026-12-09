
import httpx

from backend.app.core.config import settings


EMBEDDING_MODEL = "nomic-embed-text"
EMBEDDING_DIMENSIONS = 768


def _generate_embedding(text: str, prefix: str) -> list[float]:
    """Generate an embedding using the local Ollama model."""

    if not text or not text.strip():
        raise ValueError("Text cannot be empty.")

    payload = {
        "model": EMBEDDING_MODEL,
        "prompt": f"{prefix}: {text.strip()}",
    }

    response = httpx.post(
        f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/embeddings",
        json=payload,
        timeout=60.0,
    )

    response.raise_for_status()

    embedding = response.json().get("embedding")

    if not embedding or len(embedding) != EMBEDDING_DIMENSIONS:
        raise ValueError(
            f"Expected {EMBEDDING_DIMENSIONS} dimensions, "
            f"received {len(embedding) if embedding else 0}."
        )

    return embedding


def generate_document_embedding(text: str) -> list[float]:
    """Generate an embedding for a policy document chunk."""

    return _generate_embedding(text, "search_document")


def generate_query_embedding(text: str) -> list[float]:
    """Generate an embedding for a search query."""

    return _generate_embedding(text, "search_query")
