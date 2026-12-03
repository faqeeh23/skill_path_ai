
import json
from pathlib import Path

from app.services.embedding_service import EmbeddingService
from app.services.vector_store_service import VectorStoreService
from app.services.lesson_indexing_service import LessonIndexingService


def main():

    input_path = Path(__file__).resolve().parent / (
        "lesson_chunks_750.json"
    )

    with input_path.open(
        "r",
        encoding="utf-8"
    ) as file:

        data = json.load(file)

    chunks = data["chunks"]

    # Development-only test identifiers
    lesson_id = 999999
    skill_id = 999999
    content_version = 1

    embedding_service = EmbeddingService()
    vector_store = VectorStoreService()

    try:

        indexing_service = LessonIndexingService(
            embedding_service=embedding_service,
            vector_store=vector_store
        )

        print(f"Indexing {len(chunks)} chunks...")

        result = indexing_service.index_lesson(
            lesson_id=lesson_id,
            skill_id=skill_id,
            content_version=content_version,
            chunks=chunks
        )

        print(
            json.dumps(
                result,
                indent=4,
                ensure_ascii=False
            )
        )

    finally:

        vector_store.close()


if __name__ == "__main__":
    main()
