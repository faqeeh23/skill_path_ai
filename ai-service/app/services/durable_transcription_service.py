"""Checkpoint short audio windows so restarting a worker does not repeat the video."""
import json
from pathlib import Path
from app.pipelines.lesson_processing_pipeline import atomic_json, check_cancelled

class DurableTranscriptionService:
    WINDOW_SECONDS = 60
    MAX_SECONDS = 7200

    def __init__(self, engine, decoder=None):
        self.engine = engine
        self.decoder = decoder

    def transcribe(self, file_path):
        directory = Path(file_path).parent
        check_cancelled(directory)
        if self.decoder is None:
            import av
            from faster_whisper.audio import decode_audio
            with av.open(file_path) as media:
                if not media.duration or media.duration / av.time_base > self.MAX_SECONDS:
                    raise ValueError('Processing supports recordings up to two hours.')
            audio = decode_audio(file_path, sampling_rate=16000)
        else:
            audio = self.decoder(file_path)
        duration = len(audio) / 16000
        if not 0 < duration <= self.MAX_SECONDS:
            raise ValueError('Invalid audio duration.')
        windows = directory/'transcription-windows-v1-60'
        windows.mkdir(exist_ok=True)
        segments = []
        language = None
        probability = 0
        for start in range(0, len(audio), self.WINDOW_SECONDS * 16000):
            check_cancelled(directory)
            end = min(len(audio), start + self.WINDOW_SECONDS * 16000)
            path = windows/f'{start}.json'
            if path.exists():
                result = json.loads(path.read_text(encoding='utf-8'))
            else:
                result = self.engine.transcribe(audio[start:end], language=language)
                atomic_json(path, result)
            if result['segments'] and language is None:
                language = result.get('language')
                probability = result.get('language_probability', 0)
            offset = start / 16000
            segments.extend({**segment, 'start': round(offset+segment['start'], 2), 'end': round(min(duration, offset+segment['end']), 2)} for segment in result['segments'])
            atomic_json(directory/'state.json', {'status': 'processing', 'stage': 'transcription', 'progress_percent': round(end / len(audio) * 100), 'processed_seconds': end / 16000, 'duration_seconds': duration})
        return {'language': language, 'language_probability': probability, 'duration_seconds': round(duration,2), 'transcript': ' '.join(s['text'] for s in segments), 'segments': segments}
