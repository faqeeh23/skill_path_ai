# SkillPath AI learning runtime

Run the setup steps in the [project README](../README.md) before starting the services.

## Boundaries

React calls Laravel with the existing axios/Sanctum session and CSRF integration. Laravel owns identity, roles, enrollment, assessment snapshots, mastery and learning policies. FastAPI owns inference, structured generation, retrieval and indexing. Internal tokens remain server-side. Existing media/version boundaries, queues and persistent citations are preserved.

## Local operation

Keep MariaDB and the existing Ollama/Qdrant dependencies available. Use `ops/start-local.ps1` for a fresh local session with free ports; it does not replace running services. It launches the API, client, AI service, video/AI workers and assessment scheduler hidden, with local logs. Existing services were not restarted during this change.

- API: from `server`, `php artisan serve --host=localhost --port=8000`.
- React: from `client`, `npm run dev`.
- AI: from `ai-service`, `.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001`.
- Video worker: `php artisan queue:work ai --queue=video-processing --timeout=60 --tries=250`.
- Other AI work: `php artisan queue:work ai --queue=lesson-indexing,quiz-generation,proposal-review --timeout=310 --tries=3`.
- Expiry scheduler: `php artisan schedule:work`. For one explicit pass use `php artisan assessments:finalize-expired`. The attempt-read endpoint also finalizes overdue attempts. Historical attempts without trustworthy snapshots are not assigned invented results.

Port/service credentials retain the existing local configuration. Do not put internal AI credentials in Vite variables.

## Lesson review

Instructors save their own drafts. Saving edits to a published lesson as a draft temporarily removes it from student view. The learner keeps previous progress. An active administrator checks the video and transcript and publishes the ready lesson from the content workspace. An archived lesson must return to draft before publication.

The editor returns a review_version for the stored content. The web editors send it on updates and approval. A stale review returns HTTP 409 so the reviewer can reopen the lesson. Older API clients that omit the version still require the same role and readiness checks.

## Assessment and planning boundaries

- SaveLessonRequest validates editor input. LessonPolicy controls publication and LessonEditor checks the locked lesson before saving or publishing.
- PlacementPolicy decides when a plan may open. An enrollment has one active placement attempt across the path. An expired attempt is scored in a transaction that commits before the next attempt limit is evaluated.
- WeightedScoringService calculates weighted scores and counts wrong answers from the question snapshot without Laravel or database access. RecordAssessmentEvidence applies skill changes in a batch and assigns checkpoint practice inside the submission transaction. Admin reports use the saved score for the questions the learner actually received.
- LearningWork builds the ranked queue. Resume can return to eligible work already started even when a different practice lesson has higher priority. Explicit legacy assignments outside the current curriculum remain accessible.

## Educational policies

Admins and instructors can generate a skill checkpoint from published lesson transcripts using **Assessments → Generate questions**. Choose 1–40 questions. The default is 20. The queue stores the requested count and checks the returned draft against it before saving. A pending request or unreviewed draft cannot be silently replaced by a request for a different count. Review the questions and answer key before publishing.

One submitted placement assessment completes placement for that enrollment, even when the quiz samples only part of the curriculum. A saved draft does not count. Learners who already have evidence for every required skill can skip placement. A measured zero remains valid evidence. Skills outside the quiz keep their unknown scores and can receive beginner lessons once prerequisites are met.

The planner ranks eligible gaps by weighted priority and breaks ties by curriculum sequence. A new placement submission opens the next assigned lesson when available. Opening a saved result keeps the learner on the review screen. If no eligible lesson is ready, placement stays complete and the plan refreshes when the learner returns.

The dashboard, daily preview and lesson continuation use the same live queue. Required prerequisites must meet their targets. Pending checkpoint practice comes first, followed by the most recently started unfinished work, then descending (target mastery − current mastery) × importance. Equal priorities follow curriculum sequence and skill ID. Completed work and mastered ordinary lessons stay available for review. New assignments prefer ready video media and the closest difficulty level. The daily preview counts remaining minutes and stops at a lesson with unknown duration.

Video end and manual completion both save completion before requesting the next journey action. Watching a video does not change mastery. When no eligible lesson remains, a published checkpoint for the highest-priority eligible gap can provide new evidence.

Mastery uses server-side weighted question snapshots. First evidence initializes mastery; subsequent evidence uses EMA alpha0.3. Two or more wrong checkpoint answers for a skill trigger same-skill remediation; placement does not. An alternative ready lesson is preferred, otherwise existing work reopens. Mastered ordinary work becomes optional by deriving requirement status, without deleting history or inventing a new source enum value.

The owner approved expiry scoring: the server scores only the last answers saved before the deadline, unanswered questions are incorrect, and the expired attempt counts toward the limit. Closing the UI does not pause time. The scheduler must be running for background finalization without a subsequent request.

The owner deferred program completion. `config/learning.php` keeps completion approval false; UI exposes evidence indicators without claiming completion or implementation certification.

The owner deferred project-specific outcomes. AI idea suggestions are paused until that scope is approved; human submission, explicit revision and instructor decisions remain available. No curriculum skills are silently truncated. Future configured review scopes are validated against required leaf outcomes and the current bounded Python contract; configurations over100 are rejected clearly rather than pretending to evaluate everything.

## Content and responsibility

Readiness is derived from actual ready published leaf-linked lessons and this path’s published placement question coverage. Existing parent-linked videos are preserved and diagnosed; no automatic remapping or demonstration content is imported. Admins can inspect `/admin/curriculum/readiness` and assign responsible instructors explicitly. An instructor gains no learner-review access merely by creating a lesson or receiving incidental plan items.

`2026_12_04_190000_create_learning_workflow_records` adds only persistent `path_instructors` and `quiz_generation_requests`: explicit reviewer responsibility and queue request final outcomes are genuine state, not derivable display counters. It does not rewrite content, mastery or enrollments. Applied to the local database after isolated tests.

Quiz generation requests preserve queued/running/completed/failed outcomes, reuse pending/failed request identities, expose role-scoped state and keep generated quizzes unpublished until human review.

## Workspace behavior

Student overview uses actual journey/gaps and one next action. Personal roadmap Map/List share the same response and preserve enrollment context. Skills are searchable/filterable rows with unassessed/mastered/gap states. Assessment results persist and explain per-skill evidence. Lesson progress saves periodically/on pause and best-effort navigation boundaries, with retry; optional transcript reading is fetched through an owner-scoped endpoint. Code examples are rendered as escaped React text, never generated executable HTML. Citation seek respects content version and available media.

## Verification and scope

Use `php artisan test` (SQLite in-memory), Python `-m unittest discover -s tests -q`, `npm run lint`, `npm run build`. Regression tests cover educational boundaries, expiry, ownership, persistent requests, transcript access and prerequisite/difficulty selection.

The automated checks do not verify playback, seeking, keyboard interaction or device performance.

See the [billing guide](billing/README.md) for Stripe test mode, configuration and access rules.
