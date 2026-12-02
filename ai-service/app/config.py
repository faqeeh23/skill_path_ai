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

OLLAMA_REFINEMENT_MODEL = os.getenv(
    "OLLAMA_REFINEMENT_MODEL",
    "gemma4:26b"
)

OLLAMA_TIMEOUT = int(
    os.getenv("OLLAMA_TIMEOUT", "300")
)
