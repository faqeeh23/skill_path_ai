
import json
from pathlib import Path

from app.services.context_builder_service import (
    ContextBuilderService
)


def sample_retrieval():
    lesson = {"lesson_id": 1, "content_version": 1}
    semantic_chunk = {
        **lesson,
        "chunk_id": 2,
        "start": 30,
        "end": 45,
        "text": "Use the target attribute to open a link in a new tab.",
        "source": "semantic",
        "score": 0.9,
    }
    neighbor_chunk = {
        **lesson,
        "chunk_id": 1,
        "start": 15,
        "end": 30,
        "text": "The anchor element creates a hyperlink.",
        "source": "neighbor",
        "score": None,
    }
    return {
        **lesson,
        "question": "How do I open a link in a new tab?",
        "context": [semantic_chunk, neighbor_chunk, semantic_chunk],
    }


def main():

    input_path = Path(__file__).resolve().with_name("retrieval_results.json")
    try:
        with input_path.open(encoding="utf-8") as file:
            retrieval_results = json.load(file)
    except FileNotFoundError:
        print("No retrieval export found. Using a local sample.")
        retrieval_results = [sample_retrieval()]
        expected_sample_sources = ["C1", "C2"]
    else:
        expected_sample_sources = None

    builder = ContextBuilderService(
        max_context_chars=6000
    )

    results = []

    for retrieval in retrieval_results:

        result = builder.build(retrieval)

        assert result["context_chars"] <= 6000

        source_ids = [
            source["source_id"]
            for source in result["sources"]
        ]

        assert len(source_ids) == len(set(source_ids))
        if expected_sample_sources is not None:
            assert source_ids == expected_sample_sources

        print("\nQuestion:")
        print(retrieval["question"])

        print(
            "Selected chunks:",
            result["selected_chunks"]
        )

        print(
            "Excluded chunks:",
            result["excluded_chunks"]
        )

        print(
            "Context characters:",
            result["context_chars"]
        )

        print(
            "Sources:",
            source_ids
        )

        results.append({
            "question": retrieval["question"],
            **result
        })

    with input_path.with_name("context_builder_results.json").open(
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            results,
            file,
            indent=4,
            ensure_ascii=False
        )

    print("\nAll context builder tests passed.")


if __name__ == "__main__":
    main()
