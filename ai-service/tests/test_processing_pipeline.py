import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock
from app.pipelines.lesson_processing_pipeline import LessonProcessingPipeline, ProcessingCancelled, download_media
from app.services.transcript_validation_service import TranscriptValidationService

class PipelineTests(unittest.TestCase):
    def test_stop_during_transcription_prevents_refinement_and_indexing(self):
        def stop_while_transcribing(media_path):
            (Path(media_path).parent / 'cancelled').touch()
            return {'segments': [{'text': 'Example', 'start': 0, 'end': 1}]}

        transcriber = Mock()
        transcriber.transcribe.side_effect = stop_while_transcribing
        refiner = Mock()
        indexer = Mock()
        downloader = Mock(side_effect=lambda _, path: path.write_bytes(b'video'))
        request = {
            'lesson_id': 1, 'skill_id': 1, 'content_version': 1, 'media_key': 'example',
            'media_url': 'https://res.cloudinary.com/verified.mp4', 'lesson_title': 'Tables',
        }
        with tempfile.TemporaryDirectory() as directory:
            pipeline = LessonProcessingPipeline(directory, transcriber, refiner, Mock(), indexer, downloader)
            with self.assertRaises(ProcessingCancelled):
                pipeline.run(request)
        refiner.refine_segments.assert_not_called()
        indexer.index_lesson.assert_not_called()

    def test_resume_after_index_failure_does_not_repeat_transcription_or_refinement(self):
        original={'transcript':'A table has rows.','duration_seconds':5,'segments':[{'text':'A table has rows.','start':0,'end':5}]}
        transcriber=Mock();transcriber.transcribe.return_value=original
        refiner=Mock();refiner.refine_segments.return_value=[{**original['segments'][0],'refined_text':'A table has rows.'}]
        indexer=Mock();indexer.index_lesson.side_effect=[RuntimeError('Qdrant unavailable'),{'stored_count':1}]
        downloader=Mock(side_effect=lambda url,path:path.write_bytes(b'video'))
        request={'lesson_id':1,'skill_id':1,'content_version':1,'media_key':'immutable-video','media_url':'https://res.cloudinary.com/verified.mp4','lesson_title':'Tables'}
        with tempfile.TemporaryDirectory() as directory:
            pipeline=LessonProcessingPipeline(directory,transcriber,refiner,TranscriptValidationService(),indexer,downloader)
            with self.assertRaises(RuntimeError): pipeline.run(request)
            self.assertEqual(pipeline.run(request)['status'],'completed')
            self.assertEqual(pipeline.run(request)['status'],'completed')
            transcriber.transcribe.assert_called_once()
            refiner.refine_segments.assert_called_once()
            self.assertEqual(indexer.index_lesson.call_count,2)
            downloader.assert_called_once()

    def test_downloader_rejects_arbitrary_hosts_before_connecting(self):
        for url in ['http://127.0.0.1/private','https://example.com/video','https://res.cloudinary.com.evil.test/video','https://user:pass@res.cloudinary.com/video']:
            with self.assertRaises(ValueError): download_media(url, __import__('pathlib').Path('unused'))
