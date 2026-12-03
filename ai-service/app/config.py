import os
from dotenv import load_dotenv

load_dotenv()

WHISPER_MODEL = os.getenv("WHISPER_MODEL", "small")

WHISPER_DEVICE = os.getenv("WHISPER_DEVICE", "cpu")

WHISPER_COMPUTE_TYPE = os.getenv("WHISPER_COMPUTE_TYPE", "int8")

WHISPER_CPU_THREADS = int(os.getenv("WHISPER_CPU_THREADS", "8"))
OLLAMA_BASE_URL = os.getenv(
    "OLLAMA_BASE_URL",
    "http://localhost:11434"
)

OLLAMA_MODEL = os.getenv(
    "OLLAMA_MODEL",
    "qwen3.5:9b"
)

OLLAMA_TUTOR_MODEL = os.getenv("OLLAMA_TUTOR_MODEL", "qwen3.5:2b")

OLLAMA_QUIZ_MODEL = os.getenv("OLLAMA_QUIZ_MODEL", OLLAMA_TUTOR_MODEL)

OLLAMA_REFINEMENT_MODEL = os.getenv(
    "OLLAMA_REFINEMENT_MODEL",
    "gemma4:26b"
)

OLLAMA_EMBEDDING_MODEL = os.getenv(
    "OLLAMA_EMBEDDING_MODEL",
    "qwen3-embedding:0.6b"
)

OLLAMA_TIMEOUT = int(
    os.getenv("OLLAMA_TIMEOUT", "300")
)

QDRANT_URL = os.getenv("QDRANT_URL")

QDRANT_API_KEY = os.getenv("QDRANT_API_KEY")

QDRANT_COLLECTION = os.getenv(
    "QDRANT_COLLECTION",
    "lesson_chunks"
)

QDRANT_TIMEOUT = int(
    os.getenv("QDRANT_TIMEOUT", "30")
)

EMBEDDING_DIMENSIONS = int(
    os.getenv("EMBEDDING_DIMENSIONS", "1024")
)
