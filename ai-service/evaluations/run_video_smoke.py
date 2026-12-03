"""Short local audio fixture through real Whisper, Gemma, embeddings and a disposable Qdrant collection."""
import argparse
import json
import os
import shutil
from pathlib import Path
from time import perf_counter
from uuid import uuid4

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--audio', type=Path, required=True)
    args = parser.parse_args()
    audio = args.audio.resolve(strict=True)
    import av
    with av.open(str(audio)) as container:
        if not container.duration or container.duration / av.time_base > 60:
            raise ValueError('Use a fixture no longer than 60 seconds.')
    collection = 'skillpath_smoke_' + uuid4().hex
    os.environ['QDRANT_COLLECTION'] = collection
    from app.services.vector_store_service import VectorStoreService
    from app.services.transcription_service import TranscriptionService
    from app.services.transcript_refinement_service import TranscriptRefinementService
    from app.services.transcript_validation_service import TranscriptValidationService
    from app.services.lesson_indexing_service import LessonIndexingService
    from app.services.embedding_service import EmbeddingService
    from app.pipelines.lesson_processing_pipeline import LessonProcessingPipeline
    store = VectorStoreService()
    if store.client.collection_exists(collection):
        raise RuntimeError('Refusing to reuse an existing collection.')
    artifact_root = Path('temp/video-smoke') / collection
    started = perf_counter()
    report = {"fixture": audio.name, "status": "failed", "collection": collection}
    try:
        store.ensure_collection()
        pipeline = LessonProcessingPipeline(artifact_root, TranscriptionService(), TranscriptRefinementService(), TranscriptValidationService(), LessonIndexingService(EmbeddingService(), store), downloader=lambda url, dest: shutil.copyfile(audio, dest))
        result = pipeline.run({'lesson_id': 1, 'skill_id': 1, 'content_version': 1, 'media_key': audio.name, 'media_url': 'https://res.cloudinary.com/fixture/video/upload/local.wav', 'lesson_title': 'Semantic HTML fixture'})
        # A second call must be an artifact replay, with no expensive model work.
        replay = pipeline.run({'lesson_id': 1, 'skill_id': 1, 'content_version': 1, 'media_key': audio.name, 'media_url': 'https://res.cloudinary.com/fixture/video/upload/local.wav', 'lesson_title': 'Semantic HTML fixture'})
        if replay != result:
            raise RuntimeError('Checkpoint replay changed the result.')
        report.update(status='passed', result=result, verified_count=store.count_lesson_points(1, 1))
    except Exception as error:
        report['error_type'] = type(error).__name__
        raise
    finally:
        if store.client.collection_exists(collection):
            store.client.delete_collection(collection)
        store.close()
        report['elapsed_seconds'] = round(perf_counter()-started, 2)
        output = Path('evaluations/reports/video-smoke.json')
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps({k:v for k,v in report.items() if k not in ('result','collection')}, ensure_ascii=False), flush=True)
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
