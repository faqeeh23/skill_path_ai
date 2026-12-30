"""Private Laravel-to-AI boundary. Never expose service credentials to React."""
from app import config  # Load environment configuration before authorization dependencies run.
import logging
import os
import re
import secrets
from functools import lru_cache

import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, ConfigDict
from qdrant_client.http.exceptions import ApiException

router = APIRouter(prefix="/internal/v1")
bearer = HTTPBearer(auto_error=False)
logger = logging.getLogger(__name__)

def authorize(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    token = os.getenv("INTERNAL_API_TOKEN", "")
    if not token:
        raise HTTPException(503, "Internal service authentication is not configured.")
    if credentials is None or not secrets.compare_digest(credentials.credentials, token):
        raise HTTPException(401, "Invalid internal service credentials.")

class Message(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=2000)

class TutorRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    lesson_id: int = Field(gt=0)
    content_version: int = Field(gt=0)
    question: str = Field(min_length=1, max_length=2000)
    lesson_title: str = Field(min_length=1, max_length=255)
    skill_name: str = Field(min_length=1, max_length=255)
    history: list[Message] = Field(default_factory=list, max_length=6)

@lru_cache(maxsize=1)
def services():
    from app.config import OLLAMA_TUTOR_MODEL
    from app.services.embedding_service import EmbeddingService
    from app.services.vector_store_service import VectorStoreService
    from app.services.lesson_retrieval_service import LessonRetrievalService
    from app.services.context_builder_service import ContextBuilderService
    from app.services.llm_service import LLMService
    from app.services.tutor_prompt_service import TutorPromptService
    from app.services.tutor_response_validator import TutorResponseValidator
    from app.services.tutor_service import TutorService
    llm = LLMService(model=OLLAMA_TUTOR_MODEL)
    return (LessonRetrievalService(EmbeddingService(), VectorStoreService()), ContextBuilderService(),
            TutorService(llm, TutorPromptService(), TutorResponseValidator()))


_REFERENCE = re.compile(
    r"\b(?:it|its|this|that|these|those|they|them|the former|the latter|another example|"
    r"هذا|هذه|ذلك|تلك|هذان|هما|بينهما|بينهم|فيها|فيه|عليه|عليها|استخدامه|استخدامها|اشرحها|اشرحه|"
    r"ب?ا?ستخدمها?|ب?أستخدمها?|مثال آخر|مثال ثاني|وضح أكثر|كمل)\b"
    r"|^(?:and |what about |how about |why\b|وماذا|وكيف|وليش|لماذا\b|ليش\b)"
    r"|^(?:give me |show me |اعطيني |أعطني |اعطني )?(?:an? )?(?:example|مثال)[؟?!. ]*$",
    re.IGNORECASE,
)


def retrieval_query(request: TutorRequest) -> str:
    # Keep a new topic independent. Resolve short references with the student's
    # own words, without a second generation or indexing the assistant's answer.
    question = request.question
    if not request.history or not _REFERENCE.search(question):
        return question
    previous = next((m.content for m in reversed(request.history) if m.role == "user"), "")
    if not previous or previous == question:
        return question
    return f"{question}\n{previous[:240]}"


def focus_followup(context: dict, previous: str) -> dict:
    """Prefer matching lesson passages when continuing an example.

    Require a shared phrase, not a word like 'link'. Only lesson text can
    become evidence. Fall back to semantic retrieval for paraphrased answers.
    """
    def phrases(text):
        words = re.findall(r"\w+", text.casefold())
        return set(zip(words, words[1:], words[2:], words[3:]))

    known = phrases(previous)
    excerpts = [item for item in context.get("excerpts", []) if known & phrases(item["text"])]
    if not excerpts:
        return context
    ids = {item["source_id"] for item in excerpts}
    return {**context, "excerpts": excerpts,
            "sources": [item for item in context["sources"] if item["source_id"] in ids]}


@router.post("/tutor/answer", dependencies=[Depends(authorize)])
def answer(request: TutorRequest):
    try:
        retrieval, builder, tutor = services()
        query = retrieval_query(request)
        context = builder.build(retrieval.retrieve(query, request.lesson_id, request.content_version))
        history = request.history[-2:] if query != request.question else []
        if history and history[-1].role == "assistant":
            context = focus_followup(context, history[-1].content)
        result = tutor.answer(request.question, context, request.lesson_title, request.skill_name,
                              history=[m.model_dump() for m in history])
        return {**result, "lesson_id": request.lesson_id, "content_version": request.content_version}
    except (RuntimeError, ValueError, httpx.HTTPError, ApiException) as error:
        logger.warning("Tutor dependency failure: %s", type(error).__name__)
        raise HTTPException(503, "Tutor dependencies are temporarily unavailable.") from error
