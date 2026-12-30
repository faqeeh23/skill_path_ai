"""Versioned durable stage artifacts. Model/network clients are injected for testing."""
import hashlib
import json
import os
import time
from pathlib import Path
from urllib.parse import urlparse
import httpx
import portalocker

class ProcessingCancelled(Exception):
    pass

def check_cancelled(directory):
    if (directory / 'cancelled').exists():
        raise ProcessingCancelled()

def atomic_json(path, data):
    temporary = path.with_suffix('.tmp')
    with temporary.open('w', encoding='utf-8') as handle:
        json.dump(data, handle, ensure_ascii=False, allow_nan=False)
        handle.flush()
        os.fsync(handle.fileno())
    # Windows can deny replacement while a poller briefly has the previous
    # state open. Retry only this atomic move, never the completed model call.
    for attempt in range(6):
        try:
            os.replace(temporary, path)
            break
        except PermissionError:
            if attempt == 5:
                raise
            time.sleep(0.01 * 2**attempt)

def download_media(url, path):
    parsed = urlparse(url)
    if parsed.scheme != 'https' or parsed.hostname != 'res.cloudinary.com' or parsed.port not in (None, 443) or parsed.username or parsed.password:
        raise ValueError('Only verified Cloudinary HTTPS media is accepted.')
    temporary = path.with_suffix('.download')
    try:
        with httpx.stream('GET', url, timeout=60, follow_redirects=False) as response:
            response.raise_for_status()
            total = 0
            with temporary.open('wb') as handle:
                for block in response.iter_bytes(1024 * 1024):
                    total += len(block)
                    if total > 512 * 1024 * 1024:
                        raise ValueError('Video exceeds the processing size limit.')
                    handle.write(block)
            if total == 0:
                raise ValueError('Empty media response.')
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)

class LessonProcessingPipeline:
    def __init__(self, artifact_root, transcriber, refiner, validator, indexer, downloader=download_media, summarizer=None):
        self.root = Path(artifact_root)
        self.transcriber, self.refiner = transcriber, refiner
        self.validator, self.indexer, self.downloader = validator, indexer, downloader
        self.summarizer = summarizer

    def directory(self, lesson_id, version):
        if type(lesson_id) is not int or type(version) is not int or min(lesson_id, version) < 1:
            raise ValueError('Invalid artifact scope.')
        directory = self.root / str(lesson_id) / str(version)
        directory.mkdir(parents=True, exist_ok=True)
        return directory

    def run(self, request):
        directory = self.directory(request['lesson_id'], request['content_version'])
        with portalocker.Lock(str(directory / 'processing.lock'), timeout=0):
            check_cancelled(directory)
            # Signed playback URLs expire; bind checkpoints to the immutable media identity instead.
            identity = {key: request[key] for key in ('lesson_id', 'content_version', 'media_key', 'skill_id', 'lesson_title')}
            from app.config import WHISPER_MODEL, OLLAMA_REFINEMENT_MODEL, OLLAMA_EMBEDDING_MODEL
            identity['models'] = [WHISPER_MODEL, OLLAMA_REFINEMENT_MODEL, OLLAMA_EMBEDDING_MODEL]
            fingerprint = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
            manifest = directory / 'manifest.json'
            if manifest.exists() and json.loads(manifest.read_text(encoding='utf-8')) != identity:
                raise ValueError('Content inputs changed; allocate a new version.')
            atomic_json(manifest, identity)
            def stage(name, operation, *, label=None):
                check_cancelled(directory)
                artifact = directory / f'{name}.json'
                if artifact.exists():
                    return json.loads(artifact.read_text(encoding='utf-8'))
                atomic_json(directory / 'state.json', {'status': 'processing', 'stage': label or name, 'fingerprint': fingerprint})
                result = operation()
                check_cancelled(directory)
                atomic_json(artifact, result)
                return result
            try:
                media = directory / 'media.bin'
                if not (directory / 'transcription.json').exists() and not media.exists():
                    atomic_json(directory / 'state.json', {'status': 'processing', 'stage': 'download'})
                    self.downloader(request['media_url'], media)
                original = stage('transcription', lambda: self.transcriber.transcribe(str(media)))
                if not original.get('segments'):
                    raise ValueError('No spoken content was transcribed.')
                def refine():
                    segments = []
                    # Persist each refinement batch; a late model failure does not repeat earlier batches.
                    for offset in range(0, len(original['segments']), 5):
                        check_cancelled(directory)
                        batch_path = directory / f'refinement-{offset}.json'
                        if batch_path.exists():
                            batch = json.loads(batch_path.read_text(encoding='utf-8'))
                        else:
                            batch = self.refiner.refine_segments(original['segments'][offset:offset + 5], lesson_title=request['lesson_title'])
                            atomic_json(batch_path, batch)
                        segments.extend(batch)
                    return {**original, 'segments': segments, 'refined_transcript': ' '.join(s['refined_text'] for s in segments)}
                refined = stage('refinement', refine)
                validation = stage('validation', lambda: self.validator.validate(original, refined))
                if not validation['is_valid']:
                    raise ValueError('Transcript integrity validation failed.')
                summary = None
                if self.summarizer and request.get('generate_summary', True):
                    summary = self.summarizer.summarize(
                        refined['refined_transcript'],
                        lambda name, operation: stage(name, operation, label='summary'),
                    )
                from app.services.chunking_service import ChunkingService
                chunks = stage('chunks', lambda: ChunkingService(chunk_size=750).create_chunks(refined['segments']))
                result = stage('index', lambda: self.indexer.index_lesson(request['lesson_id'], request['skill_id'], request['content_version'], chunks))
                if result.get('stored_count') != len(chunks) or not chunks:
                    raise ValueError('Indexed chunk verification failed.')
                complete = {'status': 'completed', 'stage': 'ready', 'lesson_id': request['lesson_id'], 'content_version': request['content_version'],
                    'transcript': refined['refined_transcript'], 'stored_count': result['stored_count'], 'requires_review': True}
                if summary is not None:
                    complete['summary'] = summary
                atomic_json(directory / 'state.json', complete)
                media.unlink(missing_ok=True)
                return complete
            except ProcessingCancelled:
                raise
            except Exception:
                state_path = directory / 'state.json'
                state = json.loads(state_path.read_text(encoding='utf-8')) if state_path.exists() else {}
                atomic_json(state_path, {**state, 'status': 'failed', 'message': 'Processing failed. Retry to resume completed stages.'})
                raise
