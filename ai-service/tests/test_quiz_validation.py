
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from pydantic import ValidationError
from app.api.quizzes import PlacementRequest, QuizDraft, generate_placement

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
        question = '{"text":"Which option is correct?","explanation":"Explanation.","points":1,"options":[{"text":"A","is_correct":true},{"text":"B","is_correct":false},{"text":"C","is_correct":false}]}'
        service.return_value.generate.return_value = '{"question_1":' + question + '}'
        with self.assertRaises(HTTPException):
            generate_placement(request)
        second = question.replace("Which option is correct?", "How do labels work?")
        service.return_value.generate.return_value = '{"question_1":' + question + ',"question_2":' + second + '}'
        draft = generate_placement(request)
        self.assertEqual([41, 41], [question["skill_id"] for question in draft["questions"]])
        self.assertEqual([1, 2], [question["points"] for question in draft["questions"]])
