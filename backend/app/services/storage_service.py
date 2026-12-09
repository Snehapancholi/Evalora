
from pathlib import Path
from uuid import uuid4


# Resolve the Evalora project root
PROJECT_ROOT = Path(__file__).resolve().parents[3]

# Directory for uploaded knowledge base documents
KNOWLEDGE_BASE_DIR = (
    PROJECT_ROOT / "backend" / "storage" / "knowledge_base"
)


def save_uploaded_file(
    file_content: bytes,
    original_filename: str,
) -> str:
    """Save an uploaded document with a unique filename."""

    KNOWLEDGE_BASE_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    file_extension = Path(original_filename).suffix.lower()
    stored_filename = f"{uuid4().hex}{file_extension}"

    file_path = KNOWLEDGE_BASE_DIR / stored_filename

    file_path.write_bytes(file_content)

    return str(file_path)

