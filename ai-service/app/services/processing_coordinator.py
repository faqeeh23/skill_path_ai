"""Own queue admission, durable state and cross-process processing leases."""
import json
import logging
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import BoundedSemaphore, Lock
import portalocker
from app.pipelines.lesson_processing_pipeline import ProcessingCancelled, atomic_json, check_cancelled

class ProcessingBusy(RuntimeError):
    pass

class ProcessingCoordinator:
    def __init__(self, root, factory, executor=None, capacity=4):
        self.root = Path(root)
        self.factory = factory
        self.executor = executor or ThreadPoolExecutor(max_workers=1, thread_name_prefix='lesson-processing')
        self.capacity = BoundedSemaphore(capacity)
        self.lock = Lock()

    def directory(self, lesson, version):
        if type(lesson) is not int or type(version) is not int or min(lesson, version) < 1:
            raise ValueError('Invalid processing scope.')
        path = self.root / str(lesson) / str(version)
        path.mkdir(parents=True, exist_ok=True)
        return path

    def lease(self, directory):
        return portalocker.Lock(str(directory/'dispatch.lock'), timeout=0)

    def read(self, directory):
        if (directory/'cancelled').exists():
            return {'status': 'cancelled'}
        path = directory/'state.json'
        return json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'status': 'not_started'}

    def status(self, lesson, version):
        directory = self.directory(lesson, version)
        with self.lock:
            state = self.read(directory)
            if state['status'] not in ('queued', 'processing'):
                return state
            lease = self.lease(directory)
            try:
                lease.acquire()
            except portalocker.exceptions.LockException:
                return state
            else:
                lease.release()
                return {**state, 'status': 'interrupted', 'message': 'Worker stopped; completed stages can be resumed.'}

    def start(self, request, retry_failed=False):
        directory = self.directory(request['lesson_id'], request['content_version'])
        with self.lock:
            lease = self.lease(directory)
            try:
                lease.acquire()
            except portalocker.exceptions.LockException:
                return self.read(directory)
            state = self.read(directory)
            if state['status'] in ('completed', 'cancelled') or (state['status'] == 'failed' and not retry_failed):
                lease.release()
                return state
            if not self.capacity.acquire(blocking=False):
                lease.release()
                raise ProcessingBusy('Processing capacity is full.')
            queued = {'status': 'queued', 'stage': 'queued'}
            try:
                atomic_json(directory/'state.json', queued)
                self.executor.submit(self.run, request, directory, lease)
            except Exception:
                self.capacity.release()
                lease.release()
                atomic_json(directory/'state.json', {**queued, 'status': 'interrupted'})
                raise
            return queued

    def cancel(self, lesson, version):
        directory = self.directory(lesson, version)
        with self.lock:
            (directory/'cancelled').touch()

    def run(self, request, directory, lease):
        try:
            check_cancelled(directory)
            self.factory(self.root).run(request)
        except ProcessingCancelled:
            pass
        except Exception as error:
            state = self.read(directory)
            # Model validation failures and transport exceptions may contain lesson text or signed URLs.
            logging.getLogger(__name__).error(
                'Processing failure for lesson %s version %s at %s (%s)',
                request['lesson_id'], request['content_version'], state.get('stage', 'initialization'), type(error).__name__,
            )
            atomic_json(directory/'state.json', {'status': 'failed', 'stage': state.get('stage', 'initialization'), 'message': 'Processing failed. Review the service log, then retry to resume saved stages.'})
        finally:
            lease.release()
            self.capacity.release()
