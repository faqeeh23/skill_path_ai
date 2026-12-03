from evaluations.dataset import TutorCase


def segment_ids(chunks: list[dict]) -> set[int]:
    return {segment_id for chunk in chunks for segment_id in chunk["segment_ids"]}


def evaluate_retrieval(case: TutorCase, retrieval: dict, context: dict) -> dict:
    expected = set(case.expected_segment_ids)
    selected_ids = {source["chunk_id"] for source in context["sources"]}
    selected = [chunk for chunk in retrieval["context"] if chunk["chunk_id"] in selected_ids]
    coverage = {
        "semantic_recall": segment_ids(retrieval["matches"]),
        "expanded_recall": segment_ids(retrieval["context"]),
        "selected_context_recall": segment_ids(selected),
    }
    return {
        "expected_segment_ids": sorted(expected),
        **{
            name: len(expected & segments) / len(expected) if expected else None
            for name, segments in coverage.items()
        },
    }
