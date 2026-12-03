from time import perf_counter

from app.services.embedding_service import EmbeddingService
from app.services.vector_store_service import VectorStoreService


class LessonRetrievalService:
    QUERY_INSTRUCTION = (
        "Given a student's programming question, "
        "retrieve relevant educational transcript passages that answer the question."
    )

    def __init__(
        self,
        embedding_service: EmbeddingService,
        vector_store: VectorStoreService
    ):
        self.embedding_service = embedding_service
        self.vector_store = vector_store

    def retrieve(
        self,
        question: str,
        lesson_id: int,
        content_version: int,
        top_k: int = 3,
        neighbor_radius: int = 1,
        exact: bool = False
    ) -> dict:
        question = question.strip()
        if not question:
            raise ValueError("Question cannot be empty.")
        if min(lesson_id, content_version) < 1:
            raise ValueError("Invalid lesson or version ID.")
        if type(top_k) is not int or not 1 <= top_k <= 20:
            raise ValueError("Invalid search limit.")
        if type(neighbor_radius) is not int or not 0 <= neighbor_radius <= 2:
            raise ValueError("Invalid neighbor radius.")

        started_at = perf_counter()
        query_vector = self.embedding_service.embed(
            f"Instruct: {self.QUERY_INSTRUCTION}\nQuery: {question}"
        )
        embedded_at = perf_counter()
        matches = self.vector_store.search(
            query_vector, lesson_id, content_version, limit=top_k, exact=exact
        )
        searched_at = perf_counter()
        neighbors = []
        neighbor_seconds = 0.0
        if matches and neighbor_radius:
            neighbors = self.vector_store.get_neighbors(
                lesson_id,
                content_version,
                [match["chunk_id"] for match in matches],
                radius=neighbor_radius
            )
            neighbor_seconds = perf_counter() - searched_at

        context_by_id = {}
        for neighbor in neighbors:
            context_by_id[neighbor["chunk_id"]] = {
                **neighbor,
                "source": "neighbor",
                "score": None,
            }
        for match in matches:
            context_by_id[match["chunk_id"]] = {**match, "source": "semantic"}

        ordered_context = sorted(context_by_id.values(), key=lambda chunk: chunk["chunk_id"])
        return {
            "lesson_id": lesson_id,
            "content_version": content_version,
            "matches": matches,
            "neighbors": neighbors,
            "context": ordered_context,
            "timings": {
                "embedding_seconds": embedded_at - started_at,
                "search_seconds": searched_at - embedded_at,
                "neighbor_seconds": neighbor_seconds,
                "total_seconds": perf_counter() - started_at
            }
        }
