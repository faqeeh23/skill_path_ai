from contextlib import closing

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.api.internal import authorize
from qdrant_client.http.exceptions import ApiException

router = APIRouter(prefix="/internal/v1", dependencies=[Depends(authorize)])

class Segment(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=12000)
    start: float = Field(ge=0, le=86400, allow_inf_nan=False)
    end: float = Field(gt=0, le=86400, allow_inf_nan=False)
    @model_validator(mode="after")
    def check_time(self):
        if self.end <= self.start:
            raise ValueError("Segment end must follow its start.")
        return self

class IndexRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lesson_id: int = Field(gt=0)
    skill_id: int = Field(gt=0)
    content_version: int = Field(gt=0)
    segments: list[Segment] = Field(min_length=1, max_length=10000)

@router.post('/lessons/index')
def index(request: IndexRequest):
    from app.services.chunking_service import ChunkingService
    from app.services.embedding_service import EmbeddingService
    from app.services.vector_store_service import VectorStoreService
    from app.services.lesson_indexing_service import LessonIndexingService
    try:
        chunks = ChunkingService(chunk_size=750, overlap_segments=1).create_chunks([s.model_dump() for s in request.segments])
        with closing(VectorStoreService()) as store:
            return LessonIndexingService(EmbeddingService(), store).index_lesson(
                request.lesson_id, request.skill_id, request.content_version, chunks)
    except (ValueError, RuntimeError, ApiException) as error:
        raise HTTPException(503, 'Lesson indexing failed; retry the versioned job.') from error
