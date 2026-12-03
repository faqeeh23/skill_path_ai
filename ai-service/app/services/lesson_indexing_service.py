
from time import perf_counter

from app.services.embedding_service import EmbeddingService
from app.services.vector_store_service import VectorStoreService


class LessonIndexingService:

    def __init__(
        self,
        embedding_service: EmbeddingService,
        vector_store: VectorStoreService
    ):

        self.embedding_service = embedding_service
        self.vector_store = vector_store

    def index_lesson(
        self,
        lesson_id: int,
        skill_id: int,
        content_version: int,
        chunks: list[dict]
    ) -> dict:

        if not chunks:
            raise ValueError("No chunks to index.")

        started_at = perf_counter()

        self.vector_store.validate_collection()

        texts = [chunk["text"] for chunk in chunks]

        # Step 1: Generate embeddings
        embedding_started = perf_counter()

        embeddings = (
            self.embedding_service.embed_batch(texts)
        )

        embedding_time = perf_counter() - embedding_started

        # Step 2: Build Qdrant points
        points = self.vector_store.build_points(
            lesson_id=lesson_id,
            skill_id=skill_id,
            content_version=content_version,
            chunks=chunks,
            embeddings=embeddings
        )

        # Step 3: Store points
        upload_started = perf_counter()

        uploaded_count = self.vector_store.upsert_points(
            points
        )

        upload_time = perf_counter() - upload_started

        # Step 4: Verify stored points
        stored_count = self.vector_store.count_lesson_points(
            lesson_id,
            content_version
        )

        if stored_count != len(chunks):
            raise RuntimeError(
                f"Expected {len(chunks)} points, "
                f"found {stored_count}."
            )

        return {
            "lesson_id": lesson_id,
            "skill_id": skill_id,
            "content_version": content_version,
            "chunks_count": len(chunks),
            "uploaded_count": uploaded_count,
            "stored_count": stored_count,
            "embedding_seconds": round(embedding_time, 3),
            "upload_seconds": round(upload_time, 3),
            "total_seconds": round(
                perf_counter() - started_at, 3
            ),
            "status": "indexed"
        }
