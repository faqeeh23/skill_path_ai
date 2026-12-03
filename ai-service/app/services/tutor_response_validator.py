
import json


class TutorResponseValidator:

    VALID_STATUSES = {
        "answered",
        "insufficient_context"
    }

    def response_schema(self, available_sources: list[dict]) -> dict:
        source_ids = list(dict.fromkeys(source["source_id"] for source in available_sources))
        source_ids_schema = {"type": "array", "maxItems": 0}
        if source_ids:
            source_ids_schema = {"type": "array", "items": {"enum": source_ids}}

        return {
            "type": "object",
            "properties": {
                "answer": {"type": "string"},
                "status": {"type": "string", "enum": sorted(self.VALID_STATUSES)},
                "source_ids": source_ids_schema,
            },
            "required": ["answer", "status", "source_ids"],
            "additionalProperties": False,
        }

    def validate(
        self,
        raw_response: str,
        available_sources: list[dict]
    ) -> dict:

        try:
            data = json.loads(raw_response.strip())

        except json.JSONDecodeError as error:
            raise ValueError(
                "Tutor returned invalid JSON."
            ) from error

        if not isinstance(data, dict):
            raise ValueError("Invalid response structure.")

        answer = data.get("answer")
        status = data.get("status")
        source_ids = data.get("source_ids")

        if not isinstance(answer, str):
            raise ValueError("Invalid answer.")

        if not answer.strip():
            raise ValueError("Empty answer.")

        if (
            not isinstance(status, str)
            or status not in self.VALID_STATUSES
        ):
            raise ValueError("Invalid answer status.")

        if not isinstance(source_ids, list):
            raise ValueError("Invalid source IDs.")

        if not all(
            isinstance(source_id, str)
            for source_id in source_ids
        ):
            raise ValueError("Invalid source ID type.")

        source_map = {
            source["source_id"]: source
            for source in available_sources
        }

        unique_ids = list(dict.fromkeys(source_ids))

        for source_id in unique_ids:

            if source_id not in source_map:
                raise ValueError(
                    f"Unknown source ID: {source_id}"
                )

        if status == "answered" and not unique_ids:
            raise ValueError(
                "Answered responses require sources."
            )

        if (
            status == "insufficient_context"
            and unique_ids
        ):
            raise ValueError(
                "Abstained responses cannot cite sources."
            )

        sources = [
            source_map[source_id]
            for source_id in unique_ids
        ]

        return {
            "answer": answer.strip(),
            "status": status,
            "sources": sources
        }
