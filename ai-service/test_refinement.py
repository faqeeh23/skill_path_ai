
import argparse
import json
import time
from pathlib import Path

from app.services.transcript_refinement_service import (
    TranscriptRefinementService
)


raw_transcript = """
تقدر تعمل الروابط عن طريق التاج اي
وبتحط في خصية الاجشرف اللينك
وتقدر تعمل خلال يمو دمجة عن طريق كالس بين
او عن طريق روث بين
"""

technical_terms = [
    "HTML",
    "DOCTYPE",
    "head",
    "body",
    "div",
    "span",
    "a",
    "href",
    "src",
    "img",
    "table",
    "tr",
    "td",
    "th",
    "colspan",
    "rowspan",
    "form",
    "input",
    "button",
    "label",
    "attribute",
    "element",
    "CSS",
    "JavaScript"
]

def main():
    parser = argparse.ArgumentParser(description="Test transcript refinement with Ollama.")
    parser.add_argument("--input", type=Path, help="Whisper transcription JSON to refine.")
    parser.add_argument("--output", type=Path, help="Destination for the refined JSON.")
    parser.add_argument("--batch-size", type=int, default=5)
    args = parser.parse_args()
    if args.batch_size < 1:
        parser.error("--batch-size must be at least one")
    if args.output and not args.input:
        parser.error("--output requires --input")

    service = TranscriptRefinementService()
    print(f"Testing model: {service.llm.model}", flush=True)
    start_time = time.perf_counter()

    if args.input:
        output = args.output or args.input.with_stem(f"{args.input.stem}_refined")
        if output.resolve() == args.input.resolve():
            parser.error("--output must differ from --input")
        if output.exists():
            parser.error(f"output already exists: {output}")
        source = json.loads(args.input.read_text(encoding="utf-8-sig"))
        print(f"Refining {len(source['segments'])} segments, up to {args.batch_size} per batch.", flush=True)
        segments = service.refine_segments(
            source["segments"],
            batch_size=args.batch_size,
            lesson_title="HTML Fundamentals",
            technical_terms=technical_terms,
        )
        elapsed = round(time.perf_counter() - start_time, 2)
        result = {
            **source,
            "segments": segments,
            "refined_transcript": " ".join(segment["refined_text"] for segment in segments),
            "refinement_model": service.llm.model,
            "refinement_batch_size": args.batch_size,
            "refinement_time_seconds": elapsed,
        }
        with output.open("x", encoding="utf-8") as file:
            json.dump(result, file, ensure_ascii=False, indent=2)
            file.write("\n")
        print(f"Results saved to {output} in {elapsed:.2f}s.")
        return

    result = service.refine(
        transcript=raw_transcript,
        skill_name="HTML",
        lesson_title="HTML Fundamentals",
        lesson_description="Introduction to HTML elements, links, tables, forms and attributes.",
        technical_terms=technical_terms,
    )
    print(f"\nOriginal Transcript:\n{raw_transcript}\nRefined Transcript:\n{result}")
    print(f"\nProcessing Time: {time.perf_counter() - start_time:.2f}s")


if __name__ == "__main__":
    main()
