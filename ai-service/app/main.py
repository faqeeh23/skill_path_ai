from fastapi import FastAPI
from app.api.internal import router

app = FastAPI(
    title="Skill Path AI Service",
    description = "AI processing engine for SkillPath AI",
    version="1.0.0"
)

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "SkillPath-ai",
        "version": "1.0.0"
            }
app.include_router(router)

@app.get("/health/live")
def live():
    return {"status": "ok"}

from app.api.indexing import router as indexing_router
app.include_router(indexing_router)

@app.get("/health/ready")
def ready():
    import os
    import httpx
    from fastapi import HTTPException
    from app.config import OLLAMA_BASE_URL, OLLAMA_TUTOR_MODEL, OLLAMA_EMBEDDING_MODEL
    try:
        if not os.getenv("INTERNAL_API_TOKEN"):
            raise ValueError("Authentication not configured")
        with httpx.Client(timeout=3) as client:
            response = client.get(f"{OLLAMA_BASE_URL.rstrip('/')}/api/tags")
            response.raise_for_status()
            installed = {model["name"] for model in response.json().get("models", [])}
            if not {OLLAMA_TUTOR_MODEL, OLLAMA_EMBEDDING_MODEL}.issubset(installed):
                raise ValueError("Required models unavailable")
        from app.services.vector_store_service import VectorStoreService
        VectorStoreService().validate_collection()
    except Exception as error:
        raise HTTPException(503, "AI dependencies are not ready.") from error
    return {"status": "ready"}

from app.api.quizzes import router as quiz_router
app.include_router(quiz_router)

from app.api.processing import router as processing_router
app.include_router(processing_router)

from app.api.proposals import router as proposal_router
app.include_router(proposal_router)
