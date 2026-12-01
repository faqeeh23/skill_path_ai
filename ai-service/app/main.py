from fastapi import FastAPI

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