import unittest
from pydantic import ValidationError
from app.api.quizzes import QuizDraft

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
