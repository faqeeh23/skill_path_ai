# Learning and AI runtime

This implementation belongs to `C:/xampp/htdocs/skill_path_ai`, not the older nested checkout.
Docker and payment/Stripe implementation are deliberately excluded at the owner's request.

## Start locally

- Laravel: `cd server` then `php artisan serve --host=127.0.0.1 --port=8000`.
- AI: `cd ai-service` then `.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001`.
- React: `cd client` then `npm run dev`. Keep the existing VITE_API_URL and Sanctum configuration.
- Index worker: from server run `php artisan queue:work ai --queue=lesson-indexing --timeout=310 --tries=3`.

`AI_SERVICE_TOKEN` in Laravel and `INTERNAL_API_TOKEN` in Python must match. Never put this secret in Vite variables.
The AI connection uses a separate database queue with retry_after=360, greater than the worker timeout.
Configure a process supervisor and a shared persistent queue/cache in production. Do not expose FastAPI publicly.

## Lesson indexing

An authenticated administrator can POST `/api/admin/lessons/{lesson}/index` with validated `segments`, each containing text, start, and end.
This accepts an existing timestamped transcript; it does not automatically download, transcribe, or refine a video.
The endpoint makes the lesson a draft and allocates a pending version. The worker chunks at 750 characters,
embeds and indexes that version, verifies the result, then activates it atomically. Publication is a separate review.
Retries use stable versioned point IDs; overlapping lesson jobs are prevented. Run `php artisan queue:failed` to inspect failures.
No existing index is assumed to correspond to a database lesson. Existing lessons remain unindexed until processed.

## Student boundaries

Student lesson, progress, tutor and assessment routes require verified active Sanctum accounts and an active enrollment.
Tutor requests derive identity and the active content version on Laravel, send only six bounded messages,
and fail clearly if dependencies are unavailable. Generated answers are rendered as text, not executable HTML.
The local daily tutor cap is configurable with AI_TUTOR_DAILY_LIMIT; it is not a billing entitlement implementation.
Tutor citations are returned with each answer; citation metadata is not yet persisted with conversation history.

Assessment starts snapshot questions and correct options privately. Only question and option text/IDs reach React.
Scoring uses database snapshots, validates option membership, enforces server deadlines, and serializes mastery updates.
Scores range from 0 to 1. First evidence initializes mastery; subsequent evidence uses EMA alpha 0.3.
Personalized plans select published, ready lessons for required skill gaps with deterministic priority ordering.
Low-scoring evidence reopens existing lessons for remediation. This is an initial policy, not a calibrated learning model.

## Verification

- `cd server && php artisan test` uses an isolated SQLite in-memory database.
- `cd ai-service && .venv/Scripts/python.exe -m unittest discover -s tests -v` uses isolated API/evaluation tests.
- `cd client && npm run build` verifies frontend compilation.
- `/health/live` checks the AI process. `/health/ready` checks authentication configuration, installed Ollama models, and the Qdrant collection.

## Roadmap items still requiring implementation or live validation

- Automated download/Whisper/refinement pipeline with durable stage artifacts and recovery.
- Instructor-facing generation controls and live question-quality evaluation; the generation API/job now saves AI drafts for the existing admin review workflow.
- Project proposal review, isolated repository runner, and evidence-based final evaluation.
- Complete instructor UI integration, persisted citations, assessment timer/resume UI, notification delivery.
- Baseline/holdout live evaluation, 256/512-token comparison, model benchmarking and load testing.
- Production host selection, backup/restore exercises, monitoring, staged deployment and rollback.
- Docker and Stripe are owner-managed and not implemented here.

CI performs builds and isolated tests only. Passing CI is not proof of live AI accuracy or production readiness.

Quiz generation: POST `/api/admin/skills/{skill}/quizzes/generate`; run `php artisan queue:work ai --queue=quiz-generation --timeout=310 --tries=3`. Generated quizzes are always drafts and retain the existing human publishing checks.
