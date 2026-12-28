
import json
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from pydantic import ValidationError
from app.api.quizzes import GenerateRequest, PlacementRequest, QuizDraft, generate, generate_placement


def generated_questions(**kwargs):
    prompt = json.loads(kwargs["prompt"])
    return json.dumps({
        slot: {
            "text": f"How does {slot} apply its skill?",
            "explanation": "Explanation.",
            "correct_answer": "A",
            "distractors": ["B", "C"],
        }
        for slot in prompt["question_targets"]
    })

class QuizValidationTests(unittest.TestCase):
    def test_multiple_correct_answers_are_rejected(self):
        question = {"skill_id": 1, "text": "Question?", "explanation": "Explanation", "points": 1,
            "options": [{"text": "a", "is_correct": True}, {"text": "b", "is_correct": True}, {"text": "c", "is_correct": False}]}
        with self.assertRaises(ValidationError):
            QuizDraft.model_validate({"title": "Quiz", "questions": [question]})

    def test_duplicate_options_are_rejected(self):
        question = {"skill_id": 1, "text": "Question?", "explanation": "Explanation", "points": 1,
            "options": [{"text": " Main ", "is_correct": True}, {"text": "main", "is_correct": False}, {"text": "div", "is_correct": False}]}
        with self.assertRaises(ValidationError):
            QuizDraft.model_validate({"title": "Quiz", "questions": [question]})

    @patch("app.services.llm_service.LLMService")
    def test_placement_assigns_curriculum_ids_to_validated_question_slots(self, service):
        request = PlacementRequest(path_title="Web", skills=[
            {"skill_id": 41, "skill_name": "JSON", "lesson_context": ""},
        ])
        question = '{"text":"Which option is correct?","explanation":"Explanation.","correct_answer":"A","distractors":["B","C"]}'
        service.return_value.generate.return_value = '{"question_1":' + question + '}'
        with self.assertRaises(HTTPException):
            generate_placement(request)
        second = question.replace("Which option is correct?", "How do labels work?")
        service.return_value.generate.return_value = '{"question_1":' + question + ',"question_2":' + second + '}'
        draft = generate_placement(request)
        self.assertEqual([41, 41], [question["skill_id"] for question in draft["questions"]])
        self.assertEqual([1, 2], [question["points"] for question in draft["questions"]])

    @patch("app.services.llm_service.LLMService")
    def test_checkpoint_honors_custom_question_counts_across_batches(self, service):
        service.return_value.generate.side_effect = generated_questions
        fields = dict(skill_id=12, skill_name="HTML", lesson_context="Use a button for actions and a link for navigation. " * 2)
        for count in (1, 7, 11, 40):
            draft = generate(GenerateRequest(**fields, question_count=count))
            self.assertEqual(count, len(draft["questions"]))
        for invalid in (0, 41, 1.5, True):
            with self.assertRaises(ValidationError):
                GenerateRequest(**fields, question_count=invalid)

    @patch("app.services.llm_service.LLMService")
    def test_checkpoint_contains_twenty_grounded_question_slots(self, service):
        service.return_value.generate.side_effect = generated_questions
        context = "Use a button for actions and a link for navigation. " * 2
        request = GenerateRequest(skill_id=12, skill_name="Semantic HTML", lesson_context=context)
        draft = generate(request)
        self.assertEqual(20, len(draft["questions"]))
        self.assertEqual({12}, {question["skill_id"] for question in draft["questions"]})
        calls = service.return_value.generate.call_args_list
        prompts = [json.loads(call.kwargs["prompt"]) for call in calls]
        self.assertEqual([8, 8, 4], [len(prompt["question_targets"]) for prompt in prompts])
        self.assertEqual(context.strip(), prompts[-1]["skills"]["12"]["lesson_context"])
        self.assertIn("focus_excerpt", prompts[0]["question_targets"]["question_1"])
        self.assertEqual(16, len(prompts[-1]["avoid_repeating"]))

    @patch("app.services.llm_service.LLMService")
    def test_placement_balances_custom_count_across_all_selected_skills(self, service):
        service.return_value.generate.side_effect = generated_questions
        skills = [{"skill_id": id_, "skill_name": name, "lesson_context": ""}
                  for id_, name in enumerate(["Git", "HTML", "CSS", "JavaScript"], 1)]
        request = PlacementRequest(path_title="Web", skills=skills, question_count=11)
        draft = generate_placement(request)
        self.assertEqual([1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3], [question["skill_id"] for question in draft["questions"]])
        with self.assertRaises(ValidationError):
            PlacementRequest(path_title="Web", skills=skills, question_count=3)

    @patch("app.services.llm_service.LLMService")
    def test_only_duplicate_slots_are_retried(self, service):
        def repeat_first_question(**kwargs):
            draft = json.loads(generated_questions(**kwargs))
            if len(draft) == 2:
                draft["question_2"]["text"] = draft["question_1"]["text"]
            return json.dumps(draft)

        service.return_value.generate.side_effect = repeat_first_question
        request = PlacementRequest(path_title="Web", skills=[{"skill_id": 1, "skill_name": "Git", "lesson_context": ""}])
        draft = generate_placement(request)
        self.assertEqual(2, len(draft["questions"]))
        calls = service.return_value.generate.call_args_list
        self.assertEqual(2, len(calls))
        self.assertEqual(["question_2"], list(json.loads(calls[1].kwargs["prompt"])["question_targets"]))
