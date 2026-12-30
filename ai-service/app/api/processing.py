import os
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from app.api.internal import authorize
from app.services.processing_coordinator import ProcessingCoordinator, ProcessingBusy

router = APIRouter(prefix='/internal/v1/processing', dependencies=[Depends(authorize)])

class ProcessingRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    lesson_id: int = Field(gt=0)
    skill_id: int = Field(gt=0)
    content_version: int = Field(gt=0)
    media_url: str = Field(min_length=1, max_length=4000)
    media_key: str = Field(min_length=1, max_length=1000)
    lesson_title: str = Field(min_length=1, max_length=255)
    generate_summary: bool = True
    retry_failed: bool = False

def pipeline(root):
    from app.services.transcription_service import TranscriptionService
    from app.services.durable_transcription_service import DurableTranscriptionService
    from app.services.transcript_refinement_service import TranscriptRefinementService
    from app.services.transcript_validation_service import TranscriptValidationService
    from app.services.lesson_indexing_service import LessonIndexingService
    from app.services.lesson_summary_service import LessonSummaryService
    from app.services.embedding_service import EmbeddingService
    from app.services.vector_store_service import VectorStoreService
    from app.pipelines.lesson_processing_pipeline import LessonProcessingPipeline
    return LessonProcessingPipeline(
        root, DurableTranscriptionService(TranscriptionService()), TranscriptRefinementService(),
        TranscriptValidationService(), LessonIndexingService(EmbeddingService(), VectorStoreService()),
        summarizer=LessonSummaryService(),
    )

@lru_cache(maxsize=1)
def coordinator():
    service_root = Path(__file__).resolve().parents[2]
    root = Path(os.getenv('AI_ARTIFACT_ROOT', 'artifacts'))
    return ProcessingCoordinator(root if root.is_absolute() else service_root/root, pipeline)

@router.post('/lessons', status_code=202)
def start(request: ProcessingRequest):
    try:
        url = urlparse(request.media_url)
        valid = url.scheme == 'https' and url.hostname == 'res.cloudinary.com' and not url.username and not url.password and url.port in (None, 443)
    except ValueError:
        valid = False
    if not valid:
        raise HTTPException(422, 'Only Cloudinary HTTPS videos are accepted.')
    try:
        return coordinator().start(request.model_dump(exclude={'retry_failed'}), request.retry_failed)
    except ProcessingBusy as error:
        raise HTTPException(429, 'Processing capacity is busy; retry later.') from error

@router.get('/lessons/{lesson_id}/{version}')
def status(lesson_id: int, version: int):
    if min(lesson_id, version) < 1:
        raise HTTPException(422, 'Invalid version.')
    return coordinator().status(lesson_id, version)

@router.delete('/lessons/{lesson_id}/{version}', status_code=204)
def cancel(lesson_id: int, version: int):
    if min(lesson_id, version) < 1:
        raise HTTPException(422, 'Invalid version.')
    coordinator().cancel(lesson_id, version)
