import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock
import numpy as np
from app.services.durable_transcription_service import DurableTranscriptionService

class DurableTranscriptionTests(unittest.TestCase):
    def test_failed_second_window_resumes_and_preserves_global_timestamps(self):
        with tempfile.TemporaryDirectory() as root:
            audio=np.zeros(61*16000,dtype=np.float32)
            first={'language':'ar','language_probability':1,'segments':[{'start':1,'end':2,'text':'مرحبا'}]}
            second={'language':'ar','language_probability':1,'segments':[{'start':0,'end':1,'text':'نهاية'}]}
            engine=Mock(); engine.transcribe.side_effect=[first,RuntimeError('Interrupted'),second]
            service=DurableTranscriptionService(engine,decoder=lambda _:audio)
            with self.assertRaises(RuntimeError): service.transcribe(str(Path(root)/'media.bin'))
            result=service.transcribe(str(Path(root)/'media.bin'))
            self.assertEqual(engine.transcribe.call_count,3)
            self.assertEqual(result['segments'][1]['start'],60)
            self.assertEqual(result['transcript'],'مرحبا نهاية')
            service.transcribe(str(Path(root)/'media.bin'))
            self.assertEqual(engine.transcribe.call_count,3)
