
from qdrant_client import QdrantClient, models
import math
from uuid import uuid5, NAMESPACE_URL

from app.config import (
    OLLAMA_EMBEDDING_MODEL,
    QDRANT_URL,
    QDRANT_API_KEY,
    QDRANT_COLLECTION,
    QDRANT_TIMEOUT,
    EMBEDDING_DIMENSIONS
)


class VectorStoreService:

    def __init__(self):

        if not QDRANT_URL or not QDRANT_API_KEY:
            raise ValueError("Qdrant credentials are missing.")

        self.collection_name = QDRANT_COLLECTION
        self.dimensions = EMBEDDING_DIMENSIONS

        self.client = QdrantClient(
            url=QDRANT_URL,
            api_key=QDRANT_API_KEY,
            timeout=QDRANT_TIMEOUT
        )

    def ensure_collection(self) -> bool:

        created = False

        if not self.client.collection_exists(
            self.collection_name
        ):

            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=models.VectorParams(
                    size=self.dimensions,
                    distance=models.Distance.COSINE
                )
            )

            created = True

        self.validate_collection()
        self.ensure_payload_indexes()

        return created

    def validate_collection(self):

        info = self.client.get_collection(
            self.collection_name
        )

        config = info.config.params.vectors

        if not isinstance(config, models.VectorParams):
            raise RuntimeError(
                "Unexpected vector configuration."
            )

        if config.size != self.dimensions:
            raise RuntimeError(
                f"Expected {self.dimensions} dimensions, "
                f"found {config.size}."
            )

        if config.distance != models.Distance.COSINE:
            raise RuntimeError(
                "Collection must use cosine distance."
            )

    def ensure_payload_indexes(self):

        fields = {
            "lesson_id": models.PayloadSchemaType.INTEGER,
            "skill_id": models.PayloadSchemaType.INTEGER,
            "chunk_id": models.PayloadSchemaType.INTEGER,
            "content_version": models.PayloadSchemaType.INTEGER
        }

        info = self.client.get_collection(
            self.collection_name
        )

        existing_indexes = info.payload_schema or {}

        for field_name, field_type in fields.items():

            if field_name in existing_indexes:

                if existing_indexes[field_name].data_type != field_type:
                    raise RuntimeError(
                        f"Invalid index type for {field_name}."
                    )

                continue

            self.client.create_payload_index(
                collection_name=self.collection_name,
                field_name=field_name,
                field_schema=field_type,
                wait=True
            )

    def get_collection_info(self):

        return self.client.get_collection(
            self.collection_name
        )

    def close(self):

        self.client.close()

    @staticmethod
    def generate_point_id(
        lesson_id: int,
        content_version: int,
        chunk_id: int
    ) -> str:

        key = (
            f"skillpath-ai:"
            f"lesson:{lesson_id}:"
            f"version:{content_version}:"
            f"chunk:{chunk_id}"
        )

        return str(uuid5(NAMESPACE_URL, key))

    def build_points(
            self,
            lesson_id: int,
            skill_id: int,
            content_version: int,
            chunks: list[dict],
            embeddings: list[list[float]]
        ) -> list[models.PointStruct]:

            if min(lesson_id, skill_id, content_version) < 1:
                raise ValueError("Invalid lesson, skill or version ID.")

            if not chunks:
                raise ValueError("Chunks cannot be empty.")

            if len(chunks) != len(embeddings):
                raise ValueError(
                    "Chunks and embeddings count mismatch."
                )

            points = []
            seen_chunk_ids = set()

            for chunk, vector in zip(chunks, embeddings):

                chunk_id = chunk["chunk_id"]
                text = chunk["text"].strip()
                start = float(chunk["start"])
                end = float(chunk["end"])

                if type(chunk_id) is not int or chunk_id < 0:
                    raise ValueError("Invalid chunk ID.")

                if chunk_id in seen_chunk_ids:
                    raise ValueError(
                        f"Duplicate chunk ID: {chunk_id}"
                    )

                seen_chunk_ids.add(chunk_id)

                if not text:
                    raise ValueError(
                        f"Chunk {chunk_id} is empty."
                    )

                if (
                    not math.isfinite(start)
                    or not math.isfinite(end)
                    or start < 0
                    or end <= start
                ):
                    raise ValueError(
                        f"Invalid timestamps: {chunk_id}"
                    )

                if len(vector) != self.dimensions:
                    raise ValueError(
                        f"Invalid vector dimensions: {chunk_id}"
                    )

                if not all(math.isfinite(v) for v in vector):
                    raise ValueError("Invalid vector values.")

                if not any(vector):
                    raise ValueError("Zero embedding vector.")

                point = models.PointStruct(
                    id=self.generate_point_id(
                        lesson_id,
                        content_version,
                        chunk_id
                    ),
                    vector=vector,
                    payload={
                        "lesson_id": lesson_id,
                        "skill_id": skill_id,
                        "content_version": content_version,
                        "chunk_id": chunk_id,
                        "text": text,
                        "start": start,
                        "end": end,
                        "segment_ids": chunk.get(
                            "segment_ids", []
                        ),
                        "embedding_model": OLLAMA_EMBEDDING_MODEL
                    }
                )

                points.append(point)

            return points
    def upsert_points(
        self,
        points: list[models.PointStruct],
        batch_size: int = 64
    ) -> int:

        if not points:
            raise ValueError("Points cannot be empty.")

        if batch_size < 1:
            raise ValueError("Invalid batch size.")

        uploaded_count = 0

        for start in range(0, len(points), batch_size):

            batch = points[start:start + batch_size]

            result = self.client.upsert(
                collection_name=self.collection_name,
                points=batch,
                wait=True
            )

            if result.status != models.UpdateStatus.COMPLETED:
                raise RuntimeError(
                    f"Upsert not completed: {result.status}"
                )

            uploaded_count += len(batch)

        return uploaded_count

    @staticmethod
    def lesson_filter(
        lesson_id: int,
        content_version: int
    ) -> models.Filter:
        return models.Filter(
            must=[
                models.FieldCondition(
                    key="lesson_id", match=models.MatchValue(value=lesson_id)
                ),
                models.FieldCondition(
                    key="content_version", match=models.MatchValue(value=content_version)
                )
            ]
        )

    def search(
        self,
        query_vector: list[float],
        lesson_id: int,
        content_version: int,
        limit: int = 3,
        exact: bool = False
    ) -> list[dict]:
        if len(query_vector) != self.dimensions:
            raise ValueError("Invalid query dimensions.")
        if not all(math.isfinite(value) for value in query_vector):
            raise ValueError("Invalid query vector.")
        if not any(query_vector):
            raise ValueError("Zero query vector.")
        if type(limit) is not int or not 1 <= limit <= 20:
            raise ValueError("Invalid search limit.")

        response = self.client.query_points(
            collection_name=self.collection_name,
            query=query_vector,
            query_filter=self.lesson_filter(lesson_id, content_version),
            search_params=models.SearchParams(exact=exact),
            limit=limit,
            with_payload=True,
            with_vectors=False
        )
        return [
            {**(point.payload or {}), "point_id": str(point.id), "score": point.score}
            for point in response.points
        ]

    def get_neighbors(
        self,
        lesson_id: int,
        content_version: int,
        chunk_ids: list[int],
        radius: int = 1
    ) -> list[dict]:
        if type(radius) is not int or not 0 <= radius <= 2:
            raise ValueError("Invalid neighbor radius.")

        neighbor_ids = {
            chunk_id + offset
            for chunk_id in chunk_ids
            for offset in range(-radius, radius + 1)
            if chunk_id + offset >= 0
        }
        neighbor_ids.difference_update(chunk_ids)
        if not neighbor_ids:
            return []

        points = self.client.retrieve(
            collection_name=self.collection_name,
            ids=[
                self.generate_point_id(lesson_id, content_version, chunk_id)
                for chunk_id in sorted(neighbor_ids)
            ],
            with_payload=True,
            with_vectors=False
        )
        neighbors = [
            {**point.payload, "point_id": str(point.id)}
            for point in points
            if point.payload
            and point.payload.get("lesson_id") == lesson_id
            and point.payload.get("content_version") == content_version
            and point.payload.get("chunk_id") in neighbor_ids
        ]
        return sorted(neighbors, key=lambda chunk: chunk["chunk_id"])

    def count_lesson_points(
        self,
        lesson_id: int,
        content_version: int
    ) -> int:
        result = self.client.count(
            collection_name=self.collection_name,
            count_filter=self.lesson_filter(lesson_id, content_version),
            exact=True
        )

        return result.count
