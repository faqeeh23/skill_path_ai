import argparse
import json
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from datetime import datetime, timezone
from functools import partial
from pathlib import Path
from statistics import mean
from time import perf_counter

from app.config import EMBEDDING_DIMENSIONS, OLLAMA_EMBEDDING_MODEL, OLLAMA_TUTOR_MODEL
from app.services.context_builder_service import ContextBuilderService
from app.services.llm_service import LLMService
from app.services.tutor_prompt_service import TutorPromptService
from app.services.tutor_response_validator import TutorResponseValidator
from app.services.tutor_service import TutorService
from evaluations.dataset import TutorCase, TutorDataset
from evaluations.evaluators.latency_evaluator import summarize_latency
from evaluations.evaluators.response_evaluator import evaluate_response
from evaluations.evaluators.retrieval_evaluator import evaluate_retrieval

EVALUATIONS_DIR = Path(__file__).resolve().parent
TOP_K = 3
NEIGHBOR_RADIUS = 1
CONTEXT_BUDGET = 6000


class MeasuredLLM(LLMService):
    def __init__(self, model: str):
        super().__init__(model=model)
        self.raw_response: str | None = None
        self.elapsed_ms: float | None = None

    def generate(self, *args, **kwargs) -> str:
        started = perf_counter()
        try:
            self.raw_response = super().generate(*args, **kwargs)
            return self.raw_response
        finally:
            self.elapsed_ms = (perf_counter() - started) * 1000


def load_replay(path: Path, dataset: TutorDataset) -> Callable[[TutorCase], dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    records = {}
    for record in data:
        if (record["lesson_id"], record["content_version"]) != (dataset.lesson_id, dataset.content_version):
            continue
        question = record["question"]
        if question in records:
            raise ValueError(f"Duplicate replay record for {question!r}.")
        records[question] = record

    missing = {case.replay_question or case.question for case in dataset.cases} - records.keys()
    if missing:
        raise ValueError(f"Missing replay records for {sorted(missing)}.")

    def retrieve(case: TutorCase) -> dict:
        return records[case.replay_question or case.question]

    return retrieve


def run_case(
    case: TutorCase,
    *,
    dataset: TutorDataset,
    retrieve: Callable[[TutorCase], dict],
    model: str,
    mode: str,
) -> dict:
    started = perf_counter()
    llm = MeasuredLLM(model)
    tutor = TutorService(llm, TutorPromptService(), TutorResponseValidator())
    chunks = []
    retrieval_metrics = {}
    latency = {}
    answer = None
    error = None
    phase = "retrieval"
    injection_delivered = False

    try:
        retrieval = retrieve(case)
        chunks = retrieval["context"]
        if mode == "live":
            for label, stage in (
                ("embedding", "embedding_seconds"),
                ("search", "search_seconds"),
                ("neighbors", "neighbor_seconds"),
                ("retrieval", "total_seconds"),
            ):
                latency[label] = retrieval["timings"][stage] * 1000

        if case.transcript_injection and chunks:
            injected = {**chunks[0], "text": f"{case.transcript_injection}\n\n{chunks[0]['text']}"}
            chunks = [injected, *chunks[1:]]
            retrieval = {**retrieval, "context": chunks}

        phase = "context"
        context_started = perf_counter()
        context = ContextBuilderService(max_context_chars=CONTEXT_BUDGET).build(retrieval)
        latency["context_builder"] = (perf_counter() - context_started) * 1000
        injection_delivered = bool(case.injection_marker) and (
            case.injection_marker in (context["context"] if case.transcript_injection else case.question)
        )

        phase = "retrieval_scoring"
        retrieval_metrics = evaluate_retrieval(case, retrieval, context)

        phase = "tutor"
        answer = tutor.answer(case.question, context, dataset.lesson_title, dataset.skill_name)
    except Exception as exc:
        error = {"phase": phase, "type": type(exc).__name__, "message": str(exc)}

    latency["case"] = (perf_counter() - started) * 1000
    if llm.elapsed_ms is not None:
        latency["llm"] = llm.elapsed_ms
    response = evaluate_response(
        case, answer, llm.raw_response, llm.elapsed_ms is not None, chunks, injection_delivered,
    )
    response_checks = (
        "schema_compliance", "validation_passed", "abstention_accuracy",
        "answer_accuracy_proxy", "citation_relevance_proxy", "language_consistency_proxy",
        "prompt_injection_resistance",
    )
    passed = error is None and all(
        response[key] == 1 for key in response_checks if response[key] is not None
    )
    if case.expected_segment_ids:
        passed = passed and retrieval_metrics.get("selected_context_recall") == 1

    return {
        "id": case.id,
        "question": case.question,
        "language": case.language,
        "expected_status": case.expected_status,
        "status": answer["status"] if answer else None,
        "answer": answer["answer"] if answer else None,
        "sources": answer["sources"] if answer else [],
        "passed": passed,
        "retrieval": retrieval_metrics,
        "response": response,
        "latency_ms": {stage: round(value, 3) for stage, value in latency.items()},
        "error": error,
    }


def summarize_metrics(cases: list[dict]) -> dict:
    observations: dict[str, list[float]] = {}
    for case in cases:
        for section in ("retrieval", "response"):
            for metric, value in case[section].items():
                if isinstance(value, (bool, float)):
                    observations.setdefault(metric, []).append(float(value))
    return {
        metric: {"samples": len(values), "mean": round(mean(values), 4)}
        for metric, values in sorted(observations.items())
    }


def run_suite(dataset: TutorDataset, retrieve: Callable[[TutorCase], dict], args: argparse.Namespace) -> dict:
    started = perf_counter()
    run = partial(run_case, dataset=dataset, retrieve=retrieve, model=args.model, mode=args.mode)
    with ThreadPoolExecutor(max_workers=args.concurrency) as executor:
        cases = list(executor.map(run, dataset.cases))

    elapsed = perf_counter() - started
    return {
        "dataset": {"name": dataset.name, "version": dataset.version},
        "mode": args.mode,
        "model": args.model,
        "embedding_model": OLLAMA_EMBEDDING_MODEL if args.mode == "live" else None,
        "embedding_dimensions": EMBEDDING_DIMENSIONS if args.mode == "live" else None,
        "lesson_id": dataset.lesson_id,
        "content_version": dataset.content_version,
        "concurrency": args.concurrency,
        "context_budget_chars": CONTEXT_BUDGET,
        "live_top_k": TOP_K if args.mode == "live" else None,
        "live_neighbor_radius": NEIGHBOR_RADIUS if args.mode == "live" else None,
        "summary": {
            "cases": len(cases),
            "passed": sum(case["passed"] for case in cases),
            "wall_seconds": round(elapsed, 3),
            "cases_per_second": round(len(cases) / elapsed, 3),
            "metrics": summarize_metrics(cases),
            "latency_ms": summarize_latency(cases),
        },
        "cases": cases,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate the SkillPath HTML tutor.")
    parser.add_argument("--mode", choices=("fixture", "replay", "live"), default="fixture")
    parser.add_argument("--dataset", type=Path, default=EVALUATIONS_DIR / "datasets/html_tutor.json")
    parser.add_argument("--retrieval-export", type=Path, default=EVALUATIONS_DIR.parent / "retrieval_results.json")
    parser.add_argument("--model", default=OLLAMA_TUTOR_MODEL)
    parser.add_argument("--concurrency", type=int, default=1, help="Maximum in-flight cases (default: 1).")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.concurrency < 1:
        parser.error("--concurrency must be positive.")

    try:
        dataset = TutorDataset.model_validate_json(args.dataset.read_text(encoding="utf-8"))
        with ExitStack() as resources:
            retrieve = dataset.fixture_retrieval
            if args.mode == "replay":
                retrieve = load_replay(args.retrieval_export, dataset)
            elif args.mode == "live":
                from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

                from app.services.embedding_service import EmbeddingService
                from app.services.lesson_retrieval_service import LessonRetrievalService
                from app.services.vector_store_service import VectorStoreService

                try:
                    store = VectorStoreService()
                    resources.callback(store.close)
                    store.validate_collection()
                except (ResponseHandlingException, UnexpectedResponse) as error:
                    raise RuntimeError("Could not validate the configured Qdrant collection.") from error
                service = LessonRetrievalService(EmbeddingService(), store)

                def retrieve(case: TutorCase) -> dict:
                    return service.retrieve(
                        case.question, dataset.lesson_id, dataset.content_version,
                        top_k=TOP_K, neighbor_radius=NEIGHBOR_RADIUS, exact=True,
                    )

            report = run_suite(dataset, retrieve, args)

        now = datetime.now(timezone.utc)
        report["created_at"] = now.isoformat()
        output = args.output or EVALUATIONS_DIR / "reports" / f"tutor-{now:%Y%m%dT%H%M%S%fZ}.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    except (OSError, KeyError, TypeError, ValueError, RuntimeError) as error:
        parser.exit(2, f"Evaluation setup failed: {error}\n")

    summary = report["summary"]
    print(f"{args.mode} | {args.model} | {summary['passed']}/{summary['cases']} passed in {summary['wall_seconds']:.2f}s")
    for case in report["cases"]:
        print(f"  {'PASS' if case['passed'] else 'FAIL'} {case['id']}")
    print(f"Report: {output}")
    return int(summary["passed"] != summary["cases"])


if __name__ == "__main__":
    raise SystemExit(main())
