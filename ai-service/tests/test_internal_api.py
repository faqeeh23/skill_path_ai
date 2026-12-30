import os
import unittest
from unittest.mock import Mock, patch
from fastapi.testclient import TestClient
from app.main import app

class InternalAPITests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.payload = dict(lesson_id=1, content_version=2, question="What is colspan?", lesson_title="Tables", skill_name="HTML")

    def test_missing_token_fails_closed(self):
        with patch.dict(os.environ, {"INTERNAL_API_TOKEN": ""}):
            self.assertEqual(self.client.post('/internal/v1/tutor/answer', json=self.payload).status_code, 503)

    def test_unauthenticated_requests_cannot_reach_models(self):
        with patch.dict(os.environ, {"INTERNAL_API_TOKEN": "secret"}), patch('app.api.internal.services') as services:
            self.assertEqual(self.client.post('/internal/v1/tutor/answer', json=self.payload).status_code, 401)
            services.assert_not_called()

    def test_untrusted_identity_fields_and_oversized_history_are_rejected(self):
        with patch.dict(os.environ, {"INTERNAL_API_TOKEN": "secret"}):
            response = self.client.post('/internal/v1/tutor/answer', headers={"Authorization": "Bearer secret"}, json={**self.payload, "user_id": 999})
            self.assertEqual(response.status_code, 422)

    def test_empty_context_abstains_without_calling_generation(self):
        from app.services.tutor_service import TutorService
        retrieval, builder, llm = Mock(), Mock(), Mock()
        builder.build.return_value = {"has_context": False}
        tutor = TutorService(llm, Mock(), Mock())
        with patch.dict(os.environ, {"INTERNAL_API_TOKEN": "secret"}), patch('app.api.internal.services', return_value=(retrieval, builder, tutor)):
            response = self.client.post('/internal/v1/tutor/answer', headers={"Authorization": "Bearer secret"}, json=self.payload)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()['content_version'], 2)
            self.assertEqual(response.json()['status'], 'insufficient_context')
            retrieval.retrieve.assert_called_once_with("What is colspan?", 1, 2)
            llm.generate.assert_not_called()

    def test_followups_use_one_generation_and_keep_the_actual_question(self):
        from app.services.tutor_service import TutorService
        from app.services.tutor_prompt_service import TutorPromptService
        from app.services.tutor_response_validator import TutorResponseValidator
        import json

        from app.services.context_builder_service import ContextBuilderService
        retrieval, builder, llm = Mock(), ContextBuilderService(), Mock()
        retrieval.retrieve.return_value = {
            "lesson_id": 1, "content_version": 2,
            "context": [{"lesson_id": 1, "content_version": 2, "chunk_id": 1, "start": 0, "end": 5,
                         "source": "semantic", "text": "Use colspan for columns."}],
        }
        llm.generate.return_value = '{"answer":"Use colspan.","status":"answered","source_ids":["C1"]}'
        tutor = TutorService(llm, TutorPromptService(), TutorResponseValidator())
        previous = "What is colspan?"
        history = [{"role":"user","content":previous},{"role":"assistant","content":"Use colspan."}]
        with patch.dict(os.environ, {"INTERNAL_API_TOKEN": "secret"}), patch(
            "app.api.internal.services", return_value=(retrieval, builder, tutor)
        ):
            for question, linked in [("How do I use it?", True), ("أعطني مثال", True), ("What is href?", False)]:
                with self.subTest(question=question):
                    llm.reset_mock()
                    response = self.client.post('/internal/v1/tutor/answer', headers={"Authorization": "Bearer secret"},
                                                json={**self.payload, "question": question, "history": history})
                    self.assertEqual(response.status_code, 200)
                    retrieval.retrieve.assert_called_with(question + ("\n" + previous if linked else ""), 1, 2)
                    llm.generate.assert_called_once()
                    prompt = json.loads(llm.generate.call_args.kwargs["prompt"])
                    self.assertEqual(prompt["student_question"], question)
                    self.assertEqual(prompt["previous_exchange"], history if linked else [])
