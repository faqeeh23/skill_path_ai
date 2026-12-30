
import math


class ChunkingService:

    def __init__(
        self,
        chunk_size: int = 1500,
        overlap_segments: int = 1
    ):
        if chunk_size < 1:
            raise ValueError("Chunk size must be positive.")

        if overlap_segments < 0:
            raise ValueError("Overlap cannot be negative.")

        self.chunk_size = chunk_size
        self.overlap_segments = overlap_segments

    def create_chunks(
        self,
        segments: list[dict]
    ) -> list[dict]:

        prepared_segments = []

        for index, segment in enumerate(segments):

            text = segment.get(
                "refined_text",
                segment["text"]
            ).strip()

            if not text:
                continue

            start = float(segment["start"])
            end = float(segment["end"])

            if (
                not math.isfinite(start)
                or not math.isfinite(end)
                or start < 0
                or end <= start
            ):
                raise ValueError(
                    f"Invalid timestamps in segment {index}."
                )

            # Manual transcript segments can exceed the entire tutor budget.
            # Keep the supplied timestamps, since word-level timings are unknown.
            while text:
                stop = self.chunk_size
                if len(text) > stop and not text[stop].isspace():
                    boundary = text.rfind(" ", 0, stop)
                    if boundary > 0:
                        stop = boundary
                prepared_segments.append({
                    "id": index,
                    "start": start,
                    "end": end,
                    "text": text[:stop].rstrip()
                })
                text = text[stop:].lstrip()

        chunks = []
        start_index = 0

        while start_index < len(prepared_segments):

            current_segments = []
            current_length = 0
            end_index = start_index

            while end_index < len(prepared_segments):

                segment = prepared_segments[end_index]

                text_length = len(segment["text"])

                separator_length = (
                    1 if current_segments else 0
                )

                next_length = (
                    current_length
                    + separator_length
                    + text_length
                )

                if (
                    current_segments
                    and next_length > self.chunk_size
                ):
                    break

                current_segments.append(segment)
                current_length = next_length
                end_index += 1

            chunk = self._build_chunk(
                chunk_id=len(chunks),
                segments=current_segments
            )

            chunks.append(chunk)

            if end_index >= len(prepared_segments):
                break

            start_index = max(
                start_index + 1,
                end_index - self.overlap_segments
            )

        return chunks

    def _build_chunk(
        self,
        chunk_id: int,
        segments: list[dict]
    ) -> dict:

        text = " ".join(
            segment["text"]
            for segment in segments
        )

        return {
            "chunk_id": chunk_id,
            "start": min(s["start"] for s in segments),
            "end": max(s["end"] for s in segments),
            "text": text,
            "segment_ids": [
                segment["id"]
                for segment in segments
            ]
        }
