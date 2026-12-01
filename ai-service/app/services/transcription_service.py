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

    print(f"Loading model: {WHISPER_MODEL}", flush=True)

    model = WhisperModel(
        WHISPER_MODEL,
        device=WHISPER_DEVICE,
        compute_type=WHISPER_COMPUTE_TYPE,
        cpu_threads=WHISPER_CPU_THREADS
    )

    print("Model loaded successfully.", flush=True)

    return model


class TranscriptionService:

    def transcribe(
        self,
        file_path: str,
        language: str | None = None,
        hotwords: str | None = None
    ) -> dict:

        model = get_whisper_model()

        print("Preparing audio...", flush=True)

        segments, info = model.transcribe(
            file_path,
            language=language,
            beam_size=3,
            word_timestamps=False,
            vad_filter=True,
            condition_on_previous_text=False,
            hotwords=hotwords
        )

        print("Starting transcription...", flush=True)
        print(f"Language: {info.language}", flush=True)
        print(f"Duration: {info.duration:.2f}s", flush=True)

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

            print(
                f"Progress: {progress:.2f}% | {text}",
                flush=True
            )

        transcript = " ".join(
            segment["text"]
            for segment in transcription_segments
        )

        print("Transcription completed!", flush=True)

        return {
            "language": info.language,
            "language_probability": round(
                info.language_probability, 4
            ),
            "duration_seconds": round(info.duration, 2),
            "transcript": transcript,
            "segments": transcription_segments
        }