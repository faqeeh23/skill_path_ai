
class ContextBuilderService:

    def __init__(
        self,
        max_context_chars: int = 6000
    ):

        if max_context_chars < 1:
            raise ValueError("Invalid context budget.")

        self.max_context_chars = max_context_chars

    @staticmethod
    def format_timestamp(seconds: float) -> str:

        total = int(seconds)

        hours, remainder = divmod(total, 3600)
        minutes, seconds = divmod(remainder, 60)

        if hours:
            return f"{hours:02}:{minutes:02}:{seconds:02}"

        return f"{minutes:02}:{seconds:02}"

    def build(
        self,
        retrieval_result: dict
    ) -> dict:

        lesson_id = retrieval_result["lesson_id"]
        content_version = retrieval_result["content_version"]

        chunks = retrieval_result.get("context", [])

        unique_chunks = {}

        for chunk in chunks:

            if chunk.get("source") not in ("semantic", "neighbor"):
                raise ValueError(f"Invalid retrieval source for chunk {chunk.get('chunk_id')}")

            if chunk.get("lesson_id") != lesson_id:
                raise ValueError("Lesson mismatch.")

            if chunk.get("content_version") != content_version:
                raise ValueError("Content version mismatch.")

            if not chunk.get("text", "").strip():
                continue

            unique_chunks[chunk["chunk_id"]] = chunk

        # Semantic results have priority over neighbors
        prioritized_chunks = sorted(
            unique_chunks.values(),
            key=lambda chunk: (
                chunk["source"] != "semantic",
                -(chunk.get("score") or 0),
                chunk["chunk_id"]
            )
        )

        selected_chunks = []
        used_chars = 0

        for chunk in prioritized_chunks:

            block = self.format_chunk(chunk)

            required_chars = len(block)

            if selected_chunks:
                required_chars += 2

            if (
                used_chars + required_chars
                > self.max_context_chars
            ):
                continue

            selected_chunks.append(chunk)
            used_chars += required_chars

        # Restore chronological order
        selected_chunks.sort(
            key=lambda chunk: chunk["chunk_id"]
        )

        context_text = "\n\n".join(
            self.format_chunk(chunk)
            for chunk in selected_chunks
        )

        sources = [
            {
                "source_id": f"C{chunk['chunk_id']}",
                "lesson_id": lesson_id,
                "content_version": content_version,
                "chunk_id": chunk["chunk_id"],
                "start": chunk["start"],
                "end": chunk["end"],
                "timestamp": self.format_timestamp(
                    chunk["start"]
                ),
                "score": chunk.get("score"),
                "retrieval_type": chunk["source"]
            }
            for chunk in selected_chunks
        ]

        return {
            "lesson_id": lesson_id,
            "content_version": content_version,
            "context": context_text,
            "excerpts": [
                {"source_id": source["source_id"], "timestamp": source["timestamp"], "text": chunk["text"].strip()}
                for source, chunk in zip(sources, selected_chunks, strict=True)
            ],
            "sources": sources,
            "context_chars": len(context_text),
            "selected_chunks": len(selected_chunks),
            "excluded_chunks": (
                len(unique_chunks) - len(selected_chunks)
            ),
            "has_context": bool(selected_chunks)
        }

    def format_chunk(self, chunk: dict) -> str:

        source_id = f"C{chunk['chunk_id']}"

        start = self.format_timestamp(chunk["start"])
        end = self.format_timestamp(chunk["end"])

        return (
            f"[Source: {source_id} | "
            f"Time: {start}-{end}]\n"
            f"{chunk['text'].strip()}"
        )
