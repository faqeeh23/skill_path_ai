# SkillPath AI learning runtime

Implementation updated 2026-12-04. Correct checkout: `C:/xampp/htdocs/skill_path_ai`.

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

## Educational policies

Select career goal/path, assess previously unassessed required leaf outcomes, then generate learning only after relevant evidence exists. Measured zero is valid evidence and is not retested as unknown. Placement can span published assessments; each subsequent placement excludes outcomes already measured. Required learning respects prerequisite eligibility; eligible gaps rank by weighted priority with deterministic sequence ties, and lesson selection prefers evidence-appropriate difficulty.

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

No browser preview or screenshots were produced for this implementation, as requested by the owner. UI/UX review and actual playback/seek/keyboard/device checks remain explicitly unverified. See the implementation resolution matrix for per-finding evidence.

Stripe Test Mode billing is now implemented; see `docs/billing/README.md` for configuration, entitlement boundaries and verification evidence. Docker, GitHub evaluation, Safe Runner, deployment and unrelated AI model optimization remain excluded.
