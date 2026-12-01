import os
from dotenv import load_dotenv

load_dotenv()

WHISPER_MODEL = os.getenv("WHISPER_MODEL", "small")

WHISPER_DEVICE = os.getenv("WHISPER_DEVICE", "cpu")

WHISPER_COMPUTE_TYPE = os.getenv("WHISPER_COMPUTE_TYPE", "int8")

WHISPER_CPU_THREADS = int(os.getenv("WHISPER_CPU_THREADS", "8"))

