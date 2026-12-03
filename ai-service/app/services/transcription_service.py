import logging
logger = logging.getLogger(__name__)
from faster_whisper import WhisperModel
from functools import lru_cache

from app.config import (
    WHISPER_MODEL,
    WHISPER_DEVICE,
    WHISPER_COMPUTE_TYPE,
    WHISPER_CPU_THREADS
)


@lru_cache(maxsize=1)
def get_whisper_model():

    logger.info(f"Loading model: {WHISPER_MODEL}")

    model = WhisperModel(
        WHISPER_MODEL,
        device=WHISPER_DEVICE,
        compute_type=WHISPER_COMPUTE_TYPE,
        cpu_threads=WHISPER_CPU_THREADS
    )

    logger.info("Model loaded successfully.")

    return model


class TranscriptionService:

    def transcribe(
        self,
        file_path: str,
        language: str | None = None,
        hotwords: str | None = None
    ) -> dict:

        model = get_whisper_model()

        logger.info("Preparing audio...")

        segments, info = model.transcribe(
            file_path,
            language=language,
            beam_size=3,
            word_timestamps=False,
            vad_filter=True,
            condition_on_previous_text=False,
            hotwords=hotwords
        )

        logger.info("Starting transcription...")
        logger.info(f"Language: {info.language}")
        logger.info(f"Duration: {info.duration:.2f}s")

        transcription_segments = []

        for segment in segments:

            if segment.start >= info.duration:
                continue

            start = max(0, segment.start)
            end = min(segment.end, info.duration)

            if end <= start:
                continue

            text = segment.text.strip()

            if not text:
                continue

            transcription_segments.append({
                "start": round(start, 2),
                "end": round(end, 2),
                "text": text
            })

            progress = min(
                end / max(info.duration, 1) * 100,
                100
            )

            logger.info(
                f"Progress: {progress:.2f}%"
            )

        transcript = " ".join(
            segment["text"]
            for segment in transcription_segments
        )

        logger.info("Transcription completed!")

        return {
            "language": info.language,
            "language_probability": round(
                info.language_probability, 4
            ),
            "duration_seconds": round(info.duration, 2),
            "transcript": transcript,
            "segments": transcription_segments
        }