import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock
from app.services.processing_coordinator import ProcessingCoordinator, ProcessingBusy
from app.pipelines.lesson_processing_pipeline import atomic_json

class DeferredExecutor:
    def __init__(self): self.work = []
    def submit(self, fn, *args): self.work.append((fn, args))
    def execute(self):
        fn,args = self.work.pop(0)
        fn(*args)

class CoordinatorTests(unittest.TestCase):
    def test_cancelled_version_cannot_start_in_another_coordinator(self):
        with tempfile.TemporaryDirectory() as root:
            executor = DeferredExecutor()
            factory = Mock()
            first = ProcessingCoordinator(root, factory, executor)
            other = ProcessingCoordinator(root, factory, executor)
            request = {'lesson_id': 1, 'content_version': 1}
            first.start(request)
            other.cancel(1, 1)
            self.assertEqual(first.status(1, 1)['status'], 'cancelled')
            executor.execute()
            factory.assert_not_called()
            self.assertEqual(first.start(request, retry_failed=True)['status'], 'cancelled')
            self.assertEqual(first.start({**request, 'content_version': 2})['status'], 'queued')
            executor.execute()

    def test_queue_is_idempotent_across_coordinators_and_recovers_after_restart(self):
        with tempfile.TemporaryDirectory() as root:
            executor = DeferredExecutor()
            worker = Mock()
            request = {'lesson_id':1,'content_version':1}
            first = ProcessingCoordinator(root, lambda _: worker, executor)
            other = ProcessingCoordinator(root, lambda _: worker, executor)
            self.assertEqual(first.status(1,1)['status'], 'not_started')
            first.start(request)
            other.start(request)
            self.assertEqual(len(executor.work),1)
            self.assertEqual(other.status(1,1)['status'],'queued')
            worker.run.side_effect = RuntimeError('Model failed')
            with self.assertLogs('app.services.processing_coordinator',level='ERROR'): executor.execute()
            self.assertEqual(first.status(1,1)['status'],'failed')
            first.start(request)
            self.assertEqual(len(executor.work),0)
            first.start(request, retry_failed=True)
            self.assertEqual(first.status(1,1)['status'],'queued')
            worker.run.side_effect = lambda _: atomic_json(Path(root)/'1/1/state.json',{'status':'completed'})
            executor.execute()
            self.assertEqual(first.status(1,1)['status'],'completed')
            first.start(request, retry_failed=True)
            self.assertEqual(len(executor.work),0)
            atomic_json(Path(root)/'1/1/state.json',{'status':'processing','stage':'transcription'})
            self.assertEqual(other.status(1,1)['status'],'interrupted')

    def test_capacity_does_not_discard_existing_work(self):
        with tempfile.TemporaryDirectory() as root:
            executor=DeferredExecutor()
            coordinator=ProcessingCoordinator(root,Mock(),executor,capacity=1)
            coordinator.start({'lesson_id':1,'content_version':1})
            with self.assertRaises(ProcessingBusy): coordinator.start({'lesson_id':2,'content_version':1})
            self.assertEqual(coordinator.status(1,1)['status'],'queued')
            executor.execute()
