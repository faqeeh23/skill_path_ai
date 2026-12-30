"""Checkpoint short audio windows so restarting a worker does not repeat the video."""
import json
from contextlib import closing
from itertools import chain
from pathlib import Path

import av
import numpy as np

from app.pipelines.lesson_processing_pipeline import atomic_json, check_cancelled

class DurableTranscriptionService:
    WINDOW_SECONDS = 60
    MAX_SECONDS = 7200
    SAMPLE_RATE = 16000

    def __init__(self, engine, decoder=None):
        self.engine = engine
        self.decoder = decoder

    def _windows(self, file_path):
        size = self.WINDOW_SECONDS * self.SAMPLE_RATE
        if self.decoder is not None:
            audio = self.decoder(file_path)
            duration = len(audio) / self.SAMPLE_RATE
            if duration > self.MAX_SECONDS:
                raise ValueError('Invalid audio duration.')
            for start in range(0, len(audio), size):
                yield audio[start:start+size], duration
            return

        # Match Whisper's 16 kHz mono input without retaining an entire
        # two-hour recording and its intermediate resampling buffers in RAM.
        with av.open(file_path, metadata_errors='ignore') as media:
            if not media.streams.audio:
                raise ValueError('The video has no audio track.')
            duration = (media.duration or 0) / av.time_base
            if not 0 < duration <= self.MAX_SECONDS:
                raise ValueError('Processing supports recordings up to two hours.')
            resampler = av.AudioResampler(format='s16', layout='mono', rate=self.SAMPLE_RATE)
            fifo = av.AudioFifo()
            for frame in chain(media.decode(audio=0), [None]):
                if frame is not None:
                    frame.pts = None
                for converted in resampler.resample(frame):
                    fifo.write(converted)
                    while fifo.samples >= size:
                        yield self._samples(fifo.read(size)), duration
            if fifo.samples:
                yield self._samples(fifo.read()), duration

    @staticmethod
    def _samples(frame):
        return frame.to_ndarray().ravel().astype(np.float32) / 32768.0

    def transcribe(self, file_path):
        directory = Path(file_path).parent
        check_cancelled(directory)
        with closing(self._windows(file_path)) as decoded:
            return self._transcribe_windows(directory, decoded)

    def _transcribe_windows(self, directory, decoded):
        windows = directory/'transcription-windows-v1-60'
        windows.mkdir(exist_ok=True)
        segments = []
        language = None
        probability = 0
        start = 0
        for audio, estimated_duration in decoded:
            check_cancelled(directory)
            end = start + len(audio)
            duration = end / self.SAMPLE_RATE
            if duration > self.MAX_SECONDS:
                raise ValueError('Invalid audio duration.')
            path = windows/f'{start}.json'
            if path.exists():
                result = json.loads(path.read_text(encoding='utf-8'))
            else:
                result = self.engine.transcribe(audio, language=language)
                atomic_json(path, result)
            if result['segments'] and language is None:
                language = result.get('language')
                probability = result.get('language_probability', 0)
            offset = start / self.SAMPLE_RATE
            segments.extend({**segment, 'start': round(offset+segment['start'], 2), 'end': round(min(duration, offset+segment['end']), 2)} for segment in result['segments'])
            atomic_json(directory/'state.json', {'status': 'processing', 'stage': 'transcription', 'progress_percent': min(100, round(duration / estimated_duration * 100)), 'processed_seconds': duration, 'duration_seconds': estimated_duration})
            start = end
        if not start:
            raise ValueError('Invalid audio duration.')
        return {'language': language, 'language_probability': probability, 'duration_seconds': round(duration,2), 'transcript': ' '.join(s['text'] for s in segments), 'segments': segments}
