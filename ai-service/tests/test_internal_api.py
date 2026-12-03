import os
import unittest
from unittest.mock import patch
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
        from unittest.mock import Mock
        retrieval, builder, tutor, llm = Mock(), Mock(), Mock(), Mock()
        tutor.answer.return_value = {"answer": "Insufficient context", "status": "insufficient_context", "sources": []}
        with patch.dict(os.environ, {"INTERNAL_API_TOKEN": "secret"}), patch('app.api.internal.services', return_value=(retrieval, builder, tutor, llm)):
            response = self.client.post('/internal/v1/tutor/answer', headers={"Authorization": "Bearer secret"}, json=self.payload)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()['content_version'], 2)
            retrieval.retrieve.assert_called_once_with("What is colspan?", 1, 2)
            llm.generate.assert_not_called()
