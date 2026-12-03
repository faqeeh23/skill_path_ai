import json
import logging
import os
import portalocker
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import BoundedSemaphore
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from app.api.internal import authorize

router = APIRouter(prefix='/internal/v1/processing', dependencies=[Depends(authorize)])
executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix='lesson-processing')
capacity = BoundedSemaphore(4)
pending = set()
import threading
pending_lock = threading.Lock()

def artifacts():
    return Path(os.getenv('AI_ARTIFACT_ROOT', './artifacts')).resolve()

class ProcessingRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    lesson_id: int = Field(gt=0)
    skill_id: int = Field(gt=0)
    content_version: int = Field(gt=0)
    media_url: str = Field(min_length=1, max_length=4000)
    media_key: str = Field(min_length=1, max_length=1000)
    lesson_title: str = Field(min_length=1, max_length=255)

def run(request):
    try:
        from app.services.transcription_service import TranscriptionService
        from app.services.transcript_refinement_service import TranscriptRefinementService
        from app.services.transcript_validation_service import TranscriptValidationService
        from app.services.lesson_indexing_service import LessonIndexingService
        from app.services.embedding_service import EmbeddingService
        from app.services.vector_store_service import VectorStoreService
        from app.pipelines.lesson_processing_pipeline import LessonProcessingPipeline
        LessonProcessingPipeline(artifacts(), TranscriptionService(), TranscriptRefinementService(), TranscriptValidationService(),
            LessonIndexingService(EmbeddingService(), VectorStoreService())).run(request.model_dump())
    except portalocker.exceptions.LockException:
        pass  # Another process holds the durable version lease.
    except Exception as error:
        logging.getLogger(__name__).exception('Lesson processing failed: %s', type(error).__name__)
        from app.pipelines.lesson_processing_pipeline import atomic_json
        directory = artifacts() / str(request.lesson_id) / str(request.content_version)
        directory.mkdir(parents=True, exist_ok=True)
        atomic_json(directory / 'state.json', {'status': 'failed', 'message': 'Processing failed. Retry to resume completed stages.'})
    finally:
        with pending_lock: pending.discard((request.lesson_id, request.content_version))
        capacity.release()

@router.post('/lessons', status_code=202)
def start(request: ProcessingRequest):
    from urllib.parse import urlparse
    url = urlparse(request.media_url)
    if url.scheme != 'https' or url.hostname != 'res.cloudinary.com' or url.username or url.password or url.port not in (None, 443):
        raise HTTPException(422, 'Only Cloudinary HTTPS videos are accepted.')
    scope = (request.lesson_id, request.content_version)
    with pending_lock:
        if scope in pending: return {'status': 'processing'}
        state = artifacts() / str(scope[0]) / str(scope[1]) / 'state.json'
        if state.exists() and json.loads(state.read_text(encoding='utf-8')).get('status') == 'completed':
            return {'status': 'completed'}
        if not capacity.acquire(blocking=False): raise HTTPException(429, 'Processing capacity is busy; retry later.')
        pending.add(scope)
    executor.submit(run, request)
    return {'status': 'queued'}

@router.get('/lessons/{lesson_id}/{version}')
def status(lesson_id: int, version: int):
    if min(lesson_id, version) < 1: raise HTTPException(422, 'Invalid version.')
    path = artifacts() / str(lesson_id) / str(version) / 'state.json'
    if not path.exists(): return {'status': 'queued'}
    return json.loads(path.read_text(encoding='utf-8'))
