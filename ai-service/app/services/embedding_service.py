import math

import httpx

from app.config import OLLAMA_BASE_URL, OLLAMA_EMBEDDING_MODEL, OLLAMA_TIMEOUT


class EmbeddingService:
    def __init__(self, model: str | None = None):
        self.base_url = OLLAMA_BASE_URL.rstrip("/")
        self.model = model or OLLAMA_EMBEDDING_MODEL
        self.timeout = OLLAMA_TIMEOUT

    def embed(self, text: str) -> list[float]:
        return self.embed_batch([text])[0]

    def embed_batch(self, texts: list[str]) -> list[list[float]]:
        if not isinstance(texts, list) or any(not isinstance(text, str) or not text.strip() for text in texts):
            raise ValueError("Embedding inputs must be non-empty text strings.")
        if not texts:
            return []

        try:
            response = httpx.post(
                f"{self.base_url}/api/embed",
                json={"model": self.model, "input": texts, "truncate": False},
                timeout=self.timeout,
            )
            response.raise_for_status()
        except httpx.TimeoutException as error:
            raise RuntimeError("Ollama embedding request timed out.") from error
        except httpx.HTTPStatusError as error:
            raise RuntimeError(f"Ollama embedding API error ({error.response.status_code}): {error.response.text}") from error
        except httpx.RequestError as error:
            raise RuntimeError("Could not reach the Ollama embedding API.") from error

        try:
            data = response.json()
        except ValueError as error:
            raise RuntimeError("Ollama returned invalid embedding JSON.") from error
        vectors = data.get("embeddings") if isinstance(data, dict) else None
        if not isinstance(vectors, list) or len(vectors) != len(texts):
            raise RuntimeError("Ollama did not return one vector per input.")

        first = vectors[0]
        dimensions = len(first) if isinstance(first, list) else 0
        if not dimensions or any(
            not isinstance(vector, list)
            or len(vector) != dimensions
            or any(type(value) not in (int, float) or not math.isfinite(value) for value in vector)
            or not any(vector)
            for vector in vectors
        ):
            raise RuntimeError("Ollama returned empty, invalid, or inconsistent vectors.")

        return vectors
