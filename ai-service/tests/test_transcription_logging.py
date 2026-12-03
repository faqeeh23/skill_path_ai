import io
import unittest
from contextlib import redirect_stdout
from types import SimpleNamespace
from unittest.mock import Mock, patch
from app.services.transcription_service import TranscriptionService

class TranscriptionLoggingTests(unittest.TestCase):
    def test_arabic_audio_survives_a_windows_console_encoding(self):
        text = "هذا شرح لغة البرمجة"
        model = Mock()
        model.transcribe.return_value = (iter([SimpleNamespace(start=0, end=1, text=text)]), SimpleNamespace(language="ar", language_probability=1, duration=1))
        buffer = io.BytesIO()
        console = io.TextIOWrapper(buffer, encoding="cp1252", errors="strict")
        with patch("app.services.transcription_service.get_whisper_model", return_value=model), redirect_stdout(console):
            result = TranscriptionService().transcribe("fixture.wav")
        self.assertEqual(result["transcript"], text)
        console.flush()
        self.assertIn(b"Progress: 100.00%", buffer.getvalue())
        self.assertNotIn(text.encode("utf-8"), buffer.getvalue())
