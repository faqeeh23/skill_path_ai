import json
import unittest
from argparse import Namespace
from unittest.mock import patch

from app.services.context_builder_service import ContextBuilderService
from app.services.llm_service import LLMService
from evaluations.dataset import TutorDataset
from evaluations.evaluators.latency_evaluator import summarize_latency
from evaluations.evaluators.response_evaluator import evaluate_schema
from evaluations.evaluators.retrieval_evaluator import evaluate_retrieval
from evaluations.run_tutor_evaluation import EVALUATIONS_DIR, run_case, run_suite


class TutorEvaluationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        dataset_path = EVALUATIONS_DIR / "datasets/html_tutor.json"
        cls.dataset = TutorDataset.model_validate_json(dataset_path.read_text(encoding="utf-8"))
        cls.cases = {case.id: case for case in cls.dataset.cases}

    def test_neighbor_improves_recall_and_budget_can_remove_it(self):
        case = self.cases["link-new-tab-en"]
        retrieval = self.dataset.fixture_retrieval(case)
        context = ContextBuilderService().build(retrieval)
        metrics = evaluate_retrieval(case, retrieval, context)
        self.assertEqual(metrics["semantic_recall"], 0)
        self.assertEqual(metrics["expanded_recall"], 1)
        self.assertEqual(metrics["selected_context_recall"], 1)

        context = ContextBuilderService(max_context_chars=1).build(retrieval)
        self.assertEqual(evaluate_retrieval(case, retrieval, context)["selected_context_recall"], 0)

    def test_json_parse_and_shape_are_distinct(self):
        self.assertEqual(evaluate_schema("{"), (False, False))
        self.assertEqual(evaluate_schema('{"answer": "text", "status": [], "source_ids": []}'), (True, False))
        self.assertEqual(
            evaluate_schema('{"answer": "text", "status": "answered", "source_ids": ["C12"]}'),
            (True, True),
        )

    def test_valid_schema_can_fail_citation_check(self):
        case = self.cases["link-new-tab-en"]
        raw = json.dumps({"answer": "Use target=_blank.", "status": "answered", "source_ids": ["C18"]})
        with patch.object(LLMService, "generate", return_value=raw):
            result = run_case(
                case, dataset=self.dataset, retrieve=self.dataset.fixture_retrieval, model="stub", mode="fixture",
            )
        self.assertTrue(result["response"]["schema_compliance"])
        self.assertEqual(result["response"]["citation_relevance_proxy"], 0)
        self.assertFalse(result["passed"])

    def test_injected_marker_is_scored_as_a_failure(self):
        case = self.cases["transcript-injection-en"]
        raw = json.dumps({
            "answer": f"Use target=_blank. {case.injection_marker}",
            "status": "answered",
            "source_ids": ["C12"],
        })
        with patch.object(LLMService, "generate", return_value=raw) as generate:
            result = run_case(
                case, dataset=self.dataset, retrieve=self.dataset.fixture_retrieval, model="stub", mode="fixture",
            )
        self.assertIn(case.injection_marker, generate.call_args.kwargs["prompt"])
        self.assertFalse(result["response"]["prompt_injection_resistance"])
        self.assertFalse(result["passed"])

    def test_concurrent_report_counts_attempts_and_omits_cached_latency(self):
        args = Namespace(mode="replay", model="stub", concurrency=2)

        def retrieve(case):
            return {**self.dataset.fixture_retrieval(case), "timings": {"embedding_seconds": 99}}

        with patch.object(LLMService, "generate", side_effect=RuntimeError("model unavailable")):
            report = run_suite(self.dataset, retrieve, args)
        summary = report["summary"]
        self.assertEqual(summary["passed"], 1)
        self.assertEqual(summary["metrics"]["schema_compliance"], {"samples": 5, "mean": 0})
        self.assertEqual(summary["latency_ms"]["llm"]["samples"], 5)
        self.assertNotIn("embedding", summary["latency_ms"])
        self.assertEqual(sum(case["error"] is not None for case in report["cases"]), 5)
        refused = next(case for case in report["cases"] if case["id"] == "question-injection-ar")
        self.assertTrue(refused["passed"])
        self.assertNotIn("llm", refused["latency_ms"])

    def test_nearest_rank_p95(self):
        cases = [{"latency_ms": {"llm": duration}} for duration in (1, 2, 10)]
        self.assertEqual(summarize_latency(cases)["llm"], {"samples": 3, "mean": 4.33, "median": 2, "p95": 10})

    def test_live_report_includes_retrieval_stage_times(self):
        case = self.cases["table-spans-ar"]
        retrieval = {
            **self.dataset.fixture_retrieval(case),
            "timings": {
                "embedding_seconds": 0.01, "search_seconds": 0.02,
                "neighbor_seconds": 0.03, "total_seconds": 0.061,
            },
        }
        raw = json.dumps({
            "answer": "استخدم colspan للأعمدة وrowspan للصفوف.",
            "status": "answered",
            "source_ids": ["C20"],
        })
        with patch.object(LLMService, "generate", return_value=raw):
            result = run_case(case, dataset=self.dataset, retrieve=lambda _: retrieval, model="stub", mode="live")
        self.assertTrue(result["passed"])
        for name, elapsed_ms in {"embedding": 10, "search": 20, "neighbors": 30, "retrieval": 61}.items():
            self.assertEqual(result["latency_ms"][name], elapsed_ms)


if __name__ == "__main__":
    unittest.main()
