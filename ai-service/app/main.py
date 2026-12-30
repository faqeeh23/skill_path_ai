from contextlib import closing
import os

import httpx
from fastapi import FastAPI, HTTPException

from app import config
from app.api import indexing, internal, processing, proposals, quizzes

app = FastAPI(
    title="Skill Path AI Service",
    description="AI processing engine for SkillPath AI",
    version="1.0.0"
)
for module in (internal, indexing, quizzes, processing, proposals):
    app.include_router(module.router)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "SkillPath-ai",
        "version": "1.0.0"
    }


@app.get("/health/live")
def live():
    return {"status": "ok"}


@app.get("/health/ready")
def ready():
    try:
        if not os.getenv("INTERNAL_API_TOKEN"):
            raise ValueError("Authentication not configured")
        with httpx.Client(timeout=3) as client:
            response = client.get(f"{config.OLLAMA_BASE_URL.rstrip('/')}/api/tags")
            response.raise_for_status()
            installed = {model["name"] for model in response.json().get("models", [])}
            required = {config.OLLAMA_TUTOR_MODEL, config.OLLAMA_EMBEDDING_MODEL,
                        config.OLLAMA_QUIZ_MODEL, config.OLLAMA_REFINEMENT_MODEL}
            if not required.issubset(installed):
                raise ValueError("Required models unavailable")
        from app.services.vector_store_service import VectorStoreService
        with closing(VectorStoreService()) as store:
            store.validate_collection()
    except Exception as error:
        raise HTTPException(503, "AI dependencies are not ready.") from error
    return {"status": "ready"}
