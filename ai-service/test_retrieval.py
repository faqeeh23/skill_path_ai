import json
from pathlib import Path
from statistics import median

from app.services.embedding_service import EmbeddingService
from app.services.lesson_retrieval_service import LessonRetrievalService
from app.services.vector_store_service import VectorStoreService


TEST_CASES = [
    ("ما التصريح اللي بحطه أول الملف عشان المتصفح يعرف إنه HTML5؟", {7}),
    ("كيف أعمل رابط ينقلني لموقع ثاني لما الطالب يضغط عليه؟", {18}),
    ("How do I make a link open in a new browser tab?", {19}),
    ("كيف أعرض نص مع الحفاظ على الفراغات والأسطر زي ما كتبتها؟", {25}),
    ("كيف أدمج خلايا تمتد على أكثر من عمود أو صف في الجدول؟", {29}),
    ("How can I associate a text label with a form input?", {30}),
    ("كيف أرسم دوائر وأشكال متداخلة داخل صفحة الويب؟", {36}),
    ("What tags create an ordered list instead of a bulleted list?", {28}),
    ("كيف أحسب ضريبة الدخل السنوية؟", set()),
]


def covered_segments(chunks: list[dict]) -> set[int]:
    return {
        segment_id
        for chunk in chunks
        for segment_id in chunk["segment_ids"]
    }


def main():
    lesson_id = 999999
    content_version = 1
    vector_store = VectorStoreService()
    semantic_hits = 0
    expanded_recalls = []
    timings = []
    out_of_scope_score = None
    retrieval_results = []

    try:
        vector_store.validate_collection()
        count = vector_store.count_lesson_points(lesson_id, content_version)
        if count != 29:
            raise RuntimeError(f"Expected the 29-point benchmark lesson, found {count} points.")

        print(f"Benchmarking lesson {lesson_id}, version {content_version} ({count} points).")
        retrieval = LessonRetrievalService(EmbeddingService(), vector_store)
        for question, expected_segments in TEST_CASES:
            result = retrieval.retrieve(
                question, lesson_id, content_version, top_k=3, neighbor_radius=1, exact=True
            )
            retrieval_results.append({"question": question, **result})
            matches = result["matches"]
            timings.append(result["timings"])
            case = {
                "question": question,
                "expected_segment_ids": sorted(expected_segments),
                "matches": [
                    {key: match[key] for key in ("chunk_id", "start", "end", "score")}
                    for match in matches
                ],
                "neighbor_chunk_ids": [chunk["chunk_id"] for chunk in result["neighbors"]],
                "context_chunk_ids": [chunk["chunk_id"] for chunk in result["context"]],
                "timings_ms": {
                    stage.removesuffix("_seconds"): round(seconds * 1000, 2)
                    for stage, seconds in result["timings"].items()
                },
            }
            if expected_segments:
                semantic_hit = bool(expected_segments & covered_segments(matches))
                expanded_recall = (
                    len(expected_segments & covered_segments(result["context"]))
                    / len(expected_segments)
                )
                semantic_hits += semantic_hit
                expanded_recalls.append(expanded_recall)
                case["semantic_hit_at_3"] = semantic_hit
                case["expanded_context_recall"] = expanded_recall
            else:
                out_of_scope_score = matches[0]["score"] if matches else None
                case["out_of_scope_top_score"] = out_of_scope_score

            print(json.dumps(case, ensure_ascii=False))

        summary = {
            "in_scope_questions": len(expanded_recalls),
            "semantic_hits_at_3": semantic_hits,
            "semantic_hit_at_3_percent": round(100 * semantic_hits / len(expanded_recalls), 2),
            "expanded_context_recall_percent": round(
                100 * sum(expanded_recalls) / len(expanded_recalls), 2
            ),
            "median_embedding_ms": round(1000 * median(t["embedding_seconds"] for t in timings), 2),
            "median_search_ms": round(1000 * median(t["search_seconds"] for t in timings), 2),
            "median_neighbor_ms": round(1000 * median(t["neighbor_seconds"] for t in timings), 2),
            "out_of_scope_top_score": out_of_scope_score,
        }
        print(json.dumps(summary, indent=4))

        output_path = Path(__file__).resolve().with_name("retrieval_results.json")
        output_path.write_text(
            json.dumps(retrieval_results, indent=4, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        print(f"Saved {len(retrieval_results)} retrieval results to {output_path.name}.")
    finally:
        vector_store.close()


if __name__ == "__main__":
    main()
