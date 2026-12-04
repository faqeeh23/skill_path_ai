# SkillPath AI — Complete Product Requirements and UI/UX Audit

2026-12-04 · Asia/Amman

## 1. Executive summary
Working technical foundation, incomplete adaptive educational journey. React and Laravel are connected. The main blockers are placement orchestration, usable curriculum coverage, mastered-item reconciliation, checkpoint policy and proposal API size. Passing isolated tests is not proof of product completion.

The four available real curricula each have zero required-skill-matching ready published lessons. Three exceed the current100-skill proposal request contract. These are distinct from API connectivity or inference speed. No overall completion percentage is asserted.

## 2. Evidence, scope and snapshot
The two latest user-supplied audit/design documents govern current scope/palette. Original SkillPath_AI_Complete_Documentation_EN.docx governs educational rules except superseded GitHub/completion scope. Relevant extracted paragraphs19,45,49–53,68–98,160–178,273,377; these are extraction paragraph positions, not source lines. Runtime docs are evidence, not overriding requirements.

Correct project: `C:\xampp\htdocs\skill_path_ai`
Commit: `a484ecfa41780285a15981c7fda4ad3ccce20467`
Concurrent user/other work changed source and data during inspection. This audit did not edit those files; audit-data.json preserves working-tree status and SHA-256 source snapshot. Final DB counts supersede earlier observations.

### Laravel
Latest rerun after concurrent lesson/test edits:59 passed /711 assertions /9.78s. Earlier run was59/707. phpunit forces SQLite :memory: with array mail/session/cache. No real DB migration/reset.

### React
Fresh npm run lint exit0. No fresh build claim; build was not rerun during this audit.

### Python
Fresh21 unittest tests passed /0.205s. Isolated, not live inference/accuracy or throughput validation.

### Browser
Real5173→8000 public/checkout and actual admin instructor directory. Existing isolated5175→8005 student/instructor fixtures; one new assessment attempt2 saved/reloaded/submitted100%/reloaded. Existing proposal response and tutor history inspected. No new real accounts, lesson publish/edit, project decision or credentials changed.

### Responsive
Desktop1440×1000/tablet768×1024/mobile390×844 sampled, not every route/device. Tablet document753 within inner768: no confirmed horizontal document overflow. Native cropped screenshots are not app defects.

### Limits
Screenshots inspected inline, not exported in this package. No full screen-reader/WCAG, complete real journey, live email/OAuth/recovery, fresh media upload/real citation seek, load/security certification or deployment validation.

### Scope
Audit/planning only. No application source/schema changes. Excludes Docker, Stripe/payment processing, GitHub evaluation/Safe Runner and unrelated AI performance work.

### Report validation
Internal links, referenced files/lines, required matrices and embedded JavaScript syntax checked statically. The browser blocks file-protocol preview; no workaround attempted and no claim of rendered-report validation. Application screenshots were inspected earlier via permitted HTTP.

### Concurrent updates
LessonPage/TutorPanel/LessonController/tests changed independently during the audit. F16 records the source correction; F35 records transcript removal. These are not changes made by this audit. Snapshot-specific evidence and retest limits are explicit.

### Proposal contract
Direct local Pydantic validation with101 synthetic skill identifiers rejects the request as too_long before any LLM/network call. Actual required counts110/103/107 therefore exceed this same boundary.

## 3. Research before design
Public primary product documentation and NN/g were inspected before this redesign proposal. Authenticated external dashboards were not studied. Coursera access yielded limited content; no detailed conclusions rely on it.

### NN/g — Vague Prototyping
[NN/g — Vague Prototyping](https://www.nngroup.com/articles/vague-prototyping/)
AI-generated familiar patterns do not replace coherent task hierarchy and flow.
F01/F12/F13: task-first progression, avoid repeating low-value cards/metrics.
Public research article.

### Apple HIG — Materials
[Apple HIG — Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
Separate navigation/control material from content; protect legibility.
F26: glass on navigation/overlays, opaque learning text/video/assessments.
Official public guidance.

### Linear — Conceptual model
[Linear — Conceptual model](https://linear.app/docs/conceptual-model)
Stable domain concepts and workflow states support consistent navigation.
Goal/path/skill/lesson/evidence vocabulary and consistent lifecycle statuses.
Public examples/docs, no authenticated workspace inspection.

### Stripe — UI components
[Stripe — UI components](https://docs.stripe.com/stripe-apps/components)
Purposeful forms, data views and focused task surfaces.
Focused editor/review; design reference only, no payments.
Official public component docs, no authenticated dashboard.

### Notion — Guides
[Notion — Guides](https://www.notion.com/help/guides)
Task-oriented organization and contextual guidance.
Design inference: guidance at placement/evidence/revision rather than generic oversized introduction.
Public guide index only, not authenticated product study.

### Vercel — Web Interface Guidelines
[Vercel — Web Interface Guidelines](https://vercel.com/design/guidelines)
Focus, keyboard, forms, responsive layout and motion are system behavior.
F07/F11/F24/F33: validate states before polish.
Official current public guidelines; repository command guidance also reviewed.

### Pluralsight — Paths
[Pluralsight — Paths](https://help.pluralsight.com/hc/en-us/articles/24418811505044-Paths)
Learning organized around outcomes and relevant continuation.
F13/F14: connect progression/evidence/next action rather than marketplace grid.
Official public help.

### Pluralsight — Skill IQ assessment comparison
[Pluralsight — Skill IQ assessment comparison](https://help.pluralsight.com/hc/en-us/articles/42596595693972-Skill-IQ-suite-and-assessment-comparison)
Different assessment purposes need clear distinctions.
F01/F04/F10: placement versus practice and explanation of results.
Official public help; no claim of identical scoring model.

### Coursera — Skills transformation
[Coursera — Skills transformation](https://www.coursera.org/business/skills-transformation)
Limited usable page content was returned.
No detailed dashboard design claims rely on this reference.
Public access limited; authenticated interface not inspected.

### W3C — Contrast minimum
[W3C — Contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
AA normal text4.5:1; large text3:1.
F07 measured1:1 fails either threshold.
Official standard guidance.

### W3C — Target size minimum
[W3C — Target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
AA24CSS pixels or defined exceptions/spacing.
44px product touch goal is a recommendation, not a universal AA requirement.
Official standard guidance.

## 4. Anti-pattern assessment

### Repeated student panels and weak hierarchy — Observed
F12/F13/F14: use one next action, skill triage and meaningful progression instead of another metrics grid.

### Oversized greeting/active path area — Observed
F12: keep goal context compact and learning action dominant.

### Auth glass/glow/repeated decorative containers — Observed
F26: retain material at control/overlay layer; simplify repeated icon decoration.

### Misleading numbering/progress — Observed
F29/F30: actual curriculum order and honest no-content state.

### Generic blue-purple gradients, fake statistics, stock imagery everywhere — Not established globally
Do not invent defects: existing semantic/technology colors and real analytics are positives. Suspicious rows need provenance review.

### Purposeful teacher rows/admin overview strips/public Map–List — Working positive
Refine current useful composition; do not replace every role with identical card layouts.

## 5. Requirements traceability
Status classifications describe evidence scope, not a product-completion calculation.

### R01 · Session authentication and roles
**Implemented and verified**. Isolated student/instructor login and actual admin directory observed; ownership/session tests pass. Local evidence is not a full security certification.
Findings: No defect assigned within verified scope.
Sources: [client/src/routes/Guard.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/routes/Guard.jsx:1), [server/routes/api.php:1](C:/xampp/htdocs/skill_path_ai/server/routes/api.php:1)

### R02 · Registration, verification and recovery
**Implemented but unverified**. Active forms/Fortify implementations and isolated tests exist. No new real registration, email delivery, OAuth consent or credential change submitted.
Findings: F24
Sources: [client/src/features/auth/pages/Register.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/Register.jsx:1), [server/app/Actions/Fortify/CreateNewUser.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Actions/Fortify/CreateNewUser.php:1), [server/app/Services/EmailVerificationService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/EmailVerificationService.php:1)

### R03 · Guided onboarding
**Missing**. Route redirects to Explore, without staged onboarding.
Findings: F01
Sources: [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)

### R04 · Learning preferences
**Partially implemented**. Validated persistence and effective notification opt-out; minutes not used by plan.
Findings: F21
Sources: [server/app/Http/Controllers/LearningPreferencesController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/LearningPreferencesController.php:1), [server/app/Notifications/LearningUpdate.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Notifications/LearningUpdate.php:1)

### R05 · Goal/catalog selection
**Implemented and verified**. Real goals/catalog/detail/roadmap observed and switching implementation inspected. Readiness is separately R10.
Findings: F29
Sources: [client/src/pages/explore/ExplorePaths.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/explore/ExplorePaths.jsx:1), [server/app/Http/Controllers/LearningCatalogController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/LearningCatalogController.php:1), [server/app/Http/Controllers/StudentPathController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/StudentPathController.php:1)

### R06 · Placement purpose and eligibility
**Inconsistent with requirements**. Assessment engine exists but activation bypasses placement and second-path snapshots repeat assessed outcomes.
Findings: F01, F04
Sources: [server/app/Http/Controllers/Student/AssessmentController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Student/AssessmentController.php:1), [server/app/Services/Assessment/QuizSubmissionService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:1)

### R07 · Weighted scoring and EMA
**Implemented and verified**. Server scores immutable displayed snapshots per skill, initializes first evidence and applies EMA alpha0.3 thereafter. Isolated tests pass; browser result100% survives reload. Not a pedagogical calibration claim.
Findings: No defect assigned within verified scope.
Sources: [server/app/Services/Assessment/WeightedScoringService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/WeightedScoringService.php:1), [server/app/Services/Learning/MasteryService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/MasteryService.php:1), [server/app/Services/Assessment/QuizSubmissionService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:1)

### R08 · Unassessed versus measured zero
**Implemented and verified**. array_key_exists/null and UI no-score state preserve the distinction; fixture display inspected.
Findings: F14
Sources: [server/app/Services/Learning/MasteryService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/MasteryService.php:1), [client/src/features/student/pages/SkillProfile.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/SkillProfile.jsx:1)

### R09 · Skill-gap explanation
**Partially implemented**. Backend gap/target weights exist; UI explicit gap/provenance/actions incomplete.
Findings: F10, F14
Sources: [server/app/Http/Controllers/StudentSkillController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/StudentSkillController.php:1), [client/src/features/student/pages/SkillProfile.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/SkillProfile.jsx:1)

### R10 · Usable published curriculum coverage
**Inconsistent with requirements**. All4 available paths lack required-skill matching ready published lessons. Parent-level ready video and new draft leaf content exist.
Findings: F02, F31
Sources: [server/app/Models/Path.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Models/Path.php:1), [server/app/Services/Learning/PersonalizedPathService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:1)

### R11 · Personalized generation and selection
**Partially implemented**. Gap-based deterministic assignments/reasons work on fixtures; eligibility, reconciliation, matching and personal roadmap incomplete.
Findings: F01, F03, F13, F34
Sources: [server/app/Services/Learning/PersonalizedPathService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:1), [client/src/features/student/pages/LearningPaths.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LearningPaths.jsx:1)

### R12 · Skip mastered learning
**Inconsistent with requirements**. Initial generation skips absent gaps; previously assigned work remains after100% mastery against80% target.
Findings: F03
Sources: [server/app/Services/Learning/PersonalizedPathService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:1)

### R13 · Assessment timer/save/resume/results
**Partially implemented**. Fresh fixture attempt2 saved, recovered after refresh, submitted100%, recovered result. Expiry and historic results incomplete.
Findings: F09, F10
Sources: [server/app/Http/Controllers/Student/AssessmentController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Student/AssessmentController.php:1), [server/app/Services/Assessment/QuizSubmissionService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:1), [client/src/features/student/pages/AssessmentPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/AssessmentPage.jsx:1)

### R14 · Checkpoint remediation rule
**Inconsistent with requirements**. Any-quiz weighted score<0.7 differs from two-wrong checkpoint requirement.
Findings: F05
Sources: [server/app/Services/Assessment/QuizSubmissionService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:1)

### R15 · Same-skill remedial assignment
**Implemented and verified**. Alternative ready same-skill lesson preferred, otherwise reopen; reason/trigger stored. Fresh isolated remediation tests pass. Trigger eligibility separately fails R14.
Findings: F05
Sources: [server/app/Services/Learning/RemediationService.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/RemediationService.php:1)

### R16 · Playback and durable progress
**Partially implemented**. Guarded media/progress endpoints and actual ready media exist; new real playback/resume/complete test not run; leave-save gap. Concurrent edits remove student transcript/summary reading; this new source-only regression needs review (F35).
Findings: F15, F35
Sources: [client/src/features/student/pages/LessonPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LessonPage.jsx:1), [server/app/Http/Controllers/Media/LessonPlaybackController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Media/LessonPlaybackController.php:1)

### R17 · RAG tutor and persistent citations
**Partially implemented**. Retrieval/version boundaries and stored sources exist; fixture history survives reload. No fresh live inference or real seek test; missing-media fallback incomplete.
Findings: F16
Sources: [server/app/Http/Controllers/Student/TutorController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Student/TutorController.php:1), [ai-service/app/api/internal.py:1](C:/xampp/htdocs/skill_path_ai/ai-service/app/api/internal.py:1), [client/src/features/tutor/TutorPanel.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/tutor/TutorPanel.jsx:1)

### R18 · Automated video pipeline
**Implemented and verified**. Versioned Whisper/refinement/index lifecycle and durable coordinator source with fresh isolated tests inspected; actual lesson6 ready version1. Earlier live evidence is contextual, not a fresh throughput/accuracy benchmark.
Findings: No defect assigned within verified scope.
Sources: [ai-service/app/pipelines/lesson_processing_pipeline.py:1](C:/xampp/htdocs/skill_path_ai/ai-service/app/pipelines/lesson_processing_pipeline.py:1), [ai-service/app/services/processing_coordinator.py:1](C:/xampp/htdocs/skill_path_ai/ai-service/app/services/processing_coordinator.py:1), [server/app/Jobs/ProcessLessonVideoJob.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Jobs/ProcessLessonVideoJob.php:1)

### R19 · Visible processing and recovery
**Partially implemented**. Teacher resources/detail and version/stage/error/progress exist; no new upload/retry or complete failure-state run this audit. ETA accuracy unverified.
Findings: No defect assigned within verified scope.
Sources: [client/src/features/instructor/Lessons.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Lessons.jsx:1), [docs/video-processing.md:1](C:/xampp/htdocs/skill_path_ai/docs/video-processing.md:1)

### R20 · Instructor content/assessment management
**Partially implemented**. Current scoped lists/detail/manual editor/generation integration exists; fresh tests pass. Writes not browser-submitted and final generation failure missing.
Findings: F19
Sources: [client/src/features/instructor/Lessons.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Lessons.jsx:1), [client/src/features/instructor/Quizzes.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Quizzes.jsx:1), [server/app/Http/Controllers/InstructorWorkspaceController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/InstructorWorkspaceController.php:1)

### R21 · AI project idea review
**Inconsistent with requirements**. Evidence validation/revision/advisory/human fallback implemented, but3 current curricula violate100-skill contract; single stored response contradictory.
Findings: F06, F18
Sources: [server/app/Jobs/ReviewProjectProposalJob.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Jobs/ReviewProjectProposalJob.php:1), [ai-service/app/api/proposals.py:1](C:/xampp/htdocs/skill_path_ai/ai-service/app/api/proposals.py:1)

### R22 · Instructor feedback and revision
**Partially implemented**. Scoped review/revision conflict guard exists; read views inspected. Student prefill and empty-plan teacher responsibility incomplete.
Findings: F17, F20
Sources: [client/src/features/student/pages/ProjectProposals.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/ProjectProposals.jsx:1), [server/app/Http/Controllers/InstructorWorkspaceController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/InstructorWorkspaceController.php:1)

### R23 · Completion in reduced scope
**Missing**. No approved replacement for excluded repository-based completion. Product decision required, not an automatic new status column.
Findings: F08
Sources: [server/app/Models/Enrollment.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Models/Enrollment.php:1), [client/src/features/student/pages/ProgressPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/ProgressPage.jsx:1)

### R24 · Admin management/analytics
**Partially implemented**. Real CRUD/filter/statistics source and actual instructor directory observed. Full mutation/mobile/a11y coverage untested; coverage dashboard missing.
Findings: F31, F33
Sources: [client/src/features/admin/pages/Overview.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Overview.jsx:1), [client/src/features/admin/pages/Analytics.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Analytics.jsx:1), [server/app/Http/Controllers/Admin/ActivityController.php:1](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Admin/ActivityController.php:1)

### R25 · Notifications and account settings
**Partially implemented**. Database notifications/filter/read/opt-out and profile/security forms exist. Student deep links incomplete; credential/email changes unsubmitted.
Findings: F22
Sources: [client/src/features/student/pages/Notifications.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Notifications.jsx:1), [client/src/features/student/pages/Settings.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Settings.jsx:1), [client/src/features/student/pages/Profile.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Profile.jsx:1)

### R26 · Professional accessible responsive system
**Partially implemented**. FA/brand/semantic/technology/theme/focus/reduced-motion foundation exists. Action contrast, mobile nav, token ownership and page hierarchy defects remain.
Findings: F07, F11, F12, F25, F26, F33
Sources: [client/src/index.css:1](C:/xampp/htdocs/skill_path_ai/client/src/index.css:1), [client/src/components/ui/TechnologyMark.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/components/ui/TechnologyMark.jsx:1), [client/src/styles/WorkspaceUi.css:1](C:/xampp/htdocs/skill_path_ai/client/src/styles/WorkspaceUi.css:1)

## 6. Separate user journeys

### Student
Register → verify → onboarding → goal → path → placement → skill analysis → personal roadmap → lesson → tutor → checkpoint → adaptive learning → idea → completion
**Working:** Local session, real catalog, switching source, fixture assessment autosave/resume/result, unassessed distinction, persisted tutor sources and access guards.
**Breaks:** Onboarding redirect; placement bypass; empty real curricula; repeated evidence; mastered work persists; remediation rule differs; proposal contract cap; completion undefined.
**Target:** One resumable current step with evidence and explanation; no route existence treated as journey completion.

### Instructor
Overview → draft/upload → process → quality review/publish → write/generate assessment → review/publish → assigned learner → proposal feedback
**Working:** Current owned lists/filter/detail/editor, video version/stages, manual assessments, published immutability, proposal revision guard.
**Breaks:** Leaf readiness gap; silent generation failure; ownership depends on already generated lessons.
**Target:** Actionable task queue, explicit final outcomes and responsible reviewer access independent of incidental plan creation.

### Admin
People → goals → taxonomy/prerequisites → path requirements → coverage → assessments → enrollments/proposals → operational analytics
**Working:** Actual directory filters/table and source-based real CRUD/activity/statistics with prerequisite order validation.
**Breaks:** Active/published totals hide missing curriculum; parent-linked content disconnect; full mutation/responsive/accessibility validation pending.
**Target:** Evidence-backed availability, actual provenance and contextual exceptions rather than decorative metrics.

## 7. Findings, severity and acceptance
P1: blocks/contradicts core learning or primary action. P2: significant functional/UX incompleteness or validation gap. P3: maintainability/polish. No P0 security/outage is asserted.

### F01 · P1 · Onboarding and placement are bypassed
**Evidence:** Source verified
/onboarding redirects to Explore. Activation generates lessons immediately. Assessment list mixes path and skill quizzes without purpose.
**Impact:** The core assess-before-personalize journey is absent.
**Recommendation:** Introduce a resumable goal/path/placement journey, with explicit placement eligibility and generation after assessment.
**Acceptance:**
- New learner completes relevant placement before receiving a plan.
- Refresh resumes the correct step without duplicate enrollment.
- Missing placement/content is explained honestly.

**Source:** [client/src/App.jsx:79](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:79), [server/app/Http/Controllers/StudentPathController.php:7](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/StudentPathController.php:7), [server/app/Http/Controllers/Student/AssessmentController.php:49](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Student/AssessmentController.php:49)

### F02 · P1 · Current paths lack ready curriculum content
**Evidence:** Database + source verified
Final read-only database snapshot: path7/8/9/10 required leaves110/54/103/107; matching published-ready lessons0/0/0/0; published quizzes2/0/2/2. Ready lesson6 targets HTML parent6 with4 children; new leaf lessons7–10 are drafts.
**Impact:** Enrollment succeeds into an empty plan despite a published video existing.
**Recommendation:** Add derived curriculum coverage/readiness and validate leaf identities. Manually review parent-linked legacy material before remapping outcomes.
**Acceptance:**
- All required leaf outcomes have an explicit content/assessment readiness state.
- Parent categories cannot be new assessable lesson/question/path references.
- Unavailable content cannot masquerade as a usable personal plan.
- Preserve video/transcript/history; no guessed mappings.

**Source:** [server/app/Models/Path.php:33](C:/xampp/htdocs/skill_path_ai/server/app/Models/Path.php:33), [server/app/Services/Learning/PersonalizedPathService.php:23](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:23), [server/app/Http/Controllers/Admin/LessonController.php:59](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Admin/LessonController.php:59)

### F03 · P1 · Assigned lessons remain after mastery reaches target
**Evidence:** Browser + source verified
Fixture browser: Semantic HTML100%, target80%, both assigned lessons still Upcoming. generate uses firstOrCreate without removing/reclassifying obsolete pending recommendations.
**Impact:** Mastered skipping works only before items exist.
**Recommendation:** Reconcile pending recommendations after evidence changes, preserving completed history and voluntary review access.
**Acceptance:**
- Mastered outcomes have no required pending work.
- Completed learning remains reviewable.
- A later justified remediation can reintroduce work once; retries are idempotent.

**Source:** [server/app/Services/Learning/PersonalizedPathService.php:26](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:26), [server/app/Services/Assessment/QuizSubmissionService.php:9](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:9), [client/src/features/student/pages/LearningPaths.jsx:74](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LearningPaths.jsx:74)

### F04 · P1 · Second-path placement repeats assessed skills
**Evidence:** Source verified
start snapshots all quiz questions without filtering missing user_skills. Original DOCX paragraph177 requires assessing only previously unassessed relevant skills.
**Impact:** Returning students repeat unnecessary placement.
**Recommendation:** Build eligible placement snapshots; keep checkpoint retakes a separate purpose.
**Acceptance:**
- Shared assessed skills excluded on second-path placement.
- Unassessed remains distinct from measured0.
- All-assessed path skips placement with an explanation.
- Preserve immutable snapshots and private answer keys.

**Source:** [server/app/Services/Assessment/QuizSubmissionService.php:30](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:30), [server/app/Services/Learning/MasteryService.php:24](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/MasteryService.php:24)

### F05 · P1 · Remediation trigger conflicts with the original rule
**Evidence:** Source verified
Code uses per-skill weighted score<0.7 for any quiz. Original DOCX paragraphs53/174 specify two or more wrong answers in one checkpoint.
**Impact:** Two wrong of10 at80% does not trigger; one heavy wrong can trigger, even in placement.
**Recommendation:** Implement the documented checkpoint error-count policy or explicitly approve a revised policy. Keep scoring/EMA separate.
**Acceptance:**
- 0/1 wrong checkpoint do not trigger;2 wrong do.
- Placement does not use checkpoint remediation.
- Prefer another ready same-skill lesson, otherwise reopen with reason and source attempt.

**Source:** [server/app/Services/Assessment/QuizSubmissionService.php:66](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:66), [server/app/Services/Learning/RemediationService.php:10](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/RemediationService.php:10)

### F06 · P1 · Proposal contract rejects three current curricula
**Evidence:** Database + source + local request-validator reproduction
FastAPI required_skills max_length100; Laravel sends all required outcomes. Current paths7/9/10 have110/103/107.
**Impact:** Request validation rejects review before inference, regardless of model speed.
**Recommendation:** Define supported project outcome scope and align cross-service contract. Do not truncate silently or blindly raise a limit.
**Acceptance:**
- Largest supported curriculum produces a valid request.
- Reviewed and omitted outcomes have an approved explicit policy.
- Incompatibility is diagnosed before queuing.
- Contract test covers more than100 skills and human fallback.

**Source:** [ai-service/app/api/proposals.py:18](C:/xampp/htdocs/skill_path_ai/ai-service/app/api/proposals.py:18), [server/app/Jobs/ReviewProjectProposalJob.php:48](C:/xampp/htdocs/skill_path_ai/server/app/Jobs/ReviewProjectProposalJob.php:48)

### F07 · P1 · Primary dashboard action has invisible text
**Evidence:** Browser computed-style + source verified
Computed Open lesson foreground/background equal rgb(60,97,160) light and rgb(168,201,255) dark: contrast1:1. .sp-content a:not(.btn) overrides custom action text.
**Impact:** Main learning action looks blank.
**Recommendation:** Give action variants ownership of foreground/background; restrict prose-link styling.
**Acceptance:**
- All action labels visible in both themes and focus/hover states.
- Normal text contrast>=4.5:1.
- Check anchor/button variants, no-path and checkpoint actions.

**Source:** [client/src/features/student/StudentDashboard.jsx:89](C:/xampp/htdocs/skill_path_ai/client/src/features/student/StudentDashboard.jsx:89), [client/src/features/student/student-dashboard.css:100](C:/xampp/htdocs/skill_path_ai/client/src/features/student/student-dashboard.css:100), [client/src/styles/WorkspaceUi.css:109](C:/xampp/htdocs/skill_path_ai/client/src/styles/WorkspaceUi.css:109)

### F08 · P1 · Completion is undefined in proposal-only scope
**Evidence:** Source verified; product decision needed
Original completion depended on repository evaluation, now excluded. Enrollment active/paused and proposal approval do not provide a reviewed replacement completion journey.
**Impact:** Student cannot know when learning is finished.
**Recommendation:** Approve an evidence-based completion definition. Compute derived state where possible; do not add an enum or award mastery from an idea automatically.
**Acceptance:**
- Completion explicitly excludes GitHub/runner.
- Remaining conditions have contextual actions.
- Approved idea never claims code execution or implementation certification.
- Status reconstructable from evidence.

**Source:** [server/app/Models/Enrollment.php:10](C:/xampp/htdocs/skill_path_ai/server/app/Models/Enrollment.php:10), [server/app/Http/Controllers/InstructorWorkspaceController.php:162](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/InstructorWorkspaceController.php:162), [client/src/features/student/pages/ProgressPage.jsx:11](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/ProgressPage.jsx:11)

### F09 · P2 · Expiry strands saved assessment work
**Evidence:** Source verified
At zero client disables submit; server rejects late submission. Expired unfinished attempts count toward max_attempts with no explicit final expired outcome/recovery.
**Impact:** Student may exhaust attempts without a scored result.
**Recommendation:** Define server-authoritative expiry, saved-answer treatment and cap policy, then expose a clear terminal outcome.
**Acceptance:**
- Background/refresh/expiry while saving yield the same outcome.
- Cap/deadline rules clear before start.
- Return/retry/help action always available.
- Client clock cannot permit unauthorized late scoring.

**Source:** [server/app/Services/Assessment/QuizSubmissionService.php:48](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/QuizSubmissionService.php:48), [client/src/features/student/pages/AssessmentPage.jsx:179](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/AssessmentPage.jsx:179)

### F10 · P2 · Results hide adaptive explanation and historical evidence gaps
**Evidence:** Browser + source verified
New fixture attempt2 autosaved/resumed/submitted100% and persisted after refresh. Result shows points/generic update only. Historic fixture attempt1 lacks score_result and shows completion text only.
**Impact:** Student cannot see how assessment changes learning.
**Recommendation:** Show skill before/after/target/gap and next action; reconstruct historic result only from trustworthy evidence.
**Acceptance:**
- New results persist and explain per-skill change.
- Old missing evidence is explicit rather than invented.
- Scoring stays based on displayed snapshot weights.

**Source:** [client/src/features/student/pages/AssessmentPage.jsx:86](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/AssessmentPage.jsx:86), [server/app/Http/Controllers/Student/AssessmentController.php:20](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Student/AssessmentController.php:20), [server/app/Services/Assessment/WeightedScoringService.php:39](C:/xampp/htdocs/skill_path_ai/server/app/Services/Assessment/WeightedScoringService.php:39)

### F11 · P2 · Mobile student navigation dominates content
**Evidence:** Browser + source verified
390px sample spends roughly430px on the full student navigation before content. Teacher has a compact Menu pattern. At768px DOM width753 within768, so no verified document overflow.
**Impact:** Learning and assessment content is pushed below the first viewport.
**Recommendation:** Compact accessible student menu; focused assessment mode with visible exit and timer.
**Acceptance:**
- 390×844 shows task content without full nav preceding it.
- Keyboard/Escape/focus return work.
- 390/768/1440 and200% zoom show no clipped actions.

**Source:** [client/src/layouts/Workspace.jsx:19](C:/xampp/htdocs/skill_path_ai/client/src/layouts/Workspace.jsx:19), [client/src/styles/Workspace.css:23](C:/xampp/htdocs/skill_path_ai/client/src/styles/Workspace.css:23), [client/src/features/student/pages/AssessmentPage.jsx:115](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/AssessmentPage.jsx:115)

### F12 · P2 · Student overview favors banner over next action
**Evidence:** Browser + source verified
Large greeting/active-path panel dominates; mastery/gaps/recommendation reasoning not summarized.
**Impact:** Reads as a course dashboard rather than adaptive guidance.
**Recommendation:** Lead with current goal, next action and why; compact evidence and lesson-progress summary.
**Acceptance:**
- Next action visible on desktop/mobile.
- Assessed/unassessed and priority gaps link to evidence.
- No fabricated streaks or decorative metrics.

**Source:** [client/src/features/student/StudentDashboard.jsx:62](C:/xampp/htdocs/skill_path_ai/client/src/features/student/StudentDashboard.jsx:62)

### F13 · P2 · Personal roadmap lacks skill progression
**Evidence:** Source verified
Public PathRoadmap has useful Map/List and module disclosure. Personal plan is a flat lesson list with reason and Completed/Upcoming.
**Impact:** Mastery, skipped outcomes, gaps and checkpoints are disconnected.
**Recommendation:** Reuse curriculum model for personal state and accessible list-first progression.
**Acceptance:**
- Lesson shows skill/gap/recommendation reason.
- Mastered/optional/remedial states not color-only.
- Map/list agree and keyboard/narrow layout works.

**Source:** [client/src/features/student/pages/LearningPaths.jsx:68](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LearningPaths.jsx:68), [client/src/pages/explore/PathRoadmap.jsx:12](C:/xampp/htdocs/skill_path_ai/client/src/pages/explore/PathRoadmap.jsx:12)

### F14 · P2 · Skill profile lacks triage and follow-up
**Evidence:** Browser + source verified
Displays mastery/target/date but no explicit gap/mastered status/evidence drill-down/action; current curricula can produce hundreds of cards.
**Impact:** Manual percentage comparisons do not tell the student what next.
**Recommendation:** Group/filter rows by unassessed/below-target/mastered/optional, with evidence and learning links.
**Acceptance:**
- Missing evidence never displayed as measured0.
- Target80/mastery100 shows mastered gap0; mastery50 shows30 percentage-point gap.
- Links retain skill/path context.

**Source:** [client/src/features/student/pages/SkillProfile.jsx:33](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/SkillProfile.jsx:33), [server/app/Http/Controllers/StudentSkillController.php:8](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/StudentSkillController.php:8)

### F15 · P2 · Playback progress can be lost on navigation
**Evidence:** Source verified
Lesson saves on pause/end, with no periodic/page-leave durable-save path. Completion is explicitly separate, which is not itself a defect. Real media playback was not newly exercised.
**Impact:** Leaving while playing can lose resume position.
**Recommendation:** Define reliable save boundary, error/retry feedback and next-step guidance; do not invent forced watching thresholds.
**Acceptance:**
- Resume near last reliably saved position.
- Failed save never claims saved.
- Completion behavior explicit and policy-consistent.

**Source:** [client/src/features/student/pages/LessonPage.jsx:92](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LessonPage.jsx:92), [client/src/features/student/pages/LessonPage.jsx:93](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LessonPage.jsx:93)

### F16 · P2 · Tutor citation fallback and code presentation remain incomplete
**Evidence:** Earlier browser observation; concurrent source correction inspected, runtime retest pending
Initial browser snapshot showed a clickable citation without media. Concurrent independent edits now render unavailable citations as noninteractive text with an explanation and add playback/history retry. This specific no-op has a source-level correction, not a new browser verification. Code examples still render as plain text and transcript excerpt fallback is absent.
**Impact:** Current remaining gap is readable technical explanation and inspectable source fallback, not a claim the earlier no-op is still in current source.
**Recommendation:** Preserve the new media/version guards and retry states; verify them in-browser and provide safe code formatting and meaningful source excerpt fallback.
**Acceptance:**
- Playable citation seeks actual segment.
- No media has useful fallback or explained disabled state.
- Persisted source/version survives refresh.
- Generated HTML is not executed.

**Source:** [client/src/features/tutor/TutorPanel.jsx:42](C:/xampp/htdocs/skill_path_ai/client/src/features/tutor/TutorPanel.jsx:42), [client/src/features/student/pages/LessonPage.jsx:8](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LessonPage.jsx:8)

### F17 · P2 · Proposal revision starts with a blank form
**Evidence:** Browser + source verified
Existing idea/review appears below an empty form; save overwrites current idea, increments revision and clears reviews.
**Impact:** Students retype and may replace reviewed work unintentionally.
**Recommendation:** Explicit prefilled revision editor, cancel, current revision context and separate AI/human feedback. Assess history storage requirement before schema change.
**Acceptance:**
- Revise preloads current values.
- Cancel does not mutate.
- Reviews carry revision/provenance.
- Stale teacher/model output cannot attach to newer idea.

**Source:** [client/src/features/student/pages/ProjectProposals.jsx:10](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/ProjectProposals.jsx:10), [server/app/Http/Controllers/Student/ProjectProposalController.php:27](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Student/ProjectProposalController.php:27)

### F18 · P2 · One observed AI response contradicts readiness
**Evidence:** Browser observation; general quality untested
Stored fixture says ready/all required skills covered but narrative says concrete evidence lacking. A milestone reverses HTML label for/input id relation. Single response, not an accuracy benchmark.
**Impact:** Technically wrong or contradictory guidance undermines trust.
**Recommendation:** Validate feedback on an annotated proposal corpus; reconcile readiness with coverage and keep final decision human.
**Acceptance:**
- Claims quote actual idea and only supplied outcomes.
- Known HTML guidance correct.
- Readiness and narrative consistent.
- No repository inspection or proficiency award claimed.

**Source:** [client/src/features/projects/ProposalReview.jsx:8](C:/xampp/htdocs/skill_path_ai/client/src/features/projects/ProposalReview.jsx:8), [ai-service/app/api/proposals.py:38](C:/xampp/htdocs/skill_path_ai/ai-service/app/api/proposals.py:38), [server/app/Jobs/ReviewProjectProposalJob.php:63](C:/xampp/htdocs/skill_path_ai/server/app/Jobs/ReviewProjectProposalJob.php:63)

### F19 · P2 · Generated quiz request has no visible final failure
**Evidence:** Source verified
GenerateQuizJob retries/notifies success, but no failed handler or persistent UI-facing generation state.
**Impact:** Accepted request can silently fail while teacher waits.
**Recommendation:** Expose idempotent queued/running/completed/failed request lifecycle and safe retry.
**Acceptance:**
- Request revisitable after navigation.
- Final failure visible with retry.
- Retry cannot create duplicate drafts.
- Manual drafts preserved.

**Source:** [server/app/Jobs/GenerateQuizJob.php:16](C:/xampp/htdocs/skill_path_ai/server/app/Jobs/GenerateQuizJob.php:16), [client/src/features/learning/components/QuizGeneration.jsx:6](C:/xampp/htdocs/skill_path_ai/client/src/features/learning/components/QuizGeneration.jsx:6)

### F20 · P2 · Human review responsibility depends on lesson assignments
**Evidence:** Source verified
Instructor students/projects scope through pathItems.lesson ownership; empty personal plans have no instructor visibility.
**Impact:** Content readiness can also block human fallback for AI failure.
**Recommendation:** Define explicit teaching/review responsibility independently of incidental plan creation; preserve least privilege.
**Acceptance:**
- Responsible teacher sees proposal before lesson recommendations exist.
- Unassigned teacher cannot review.
- proposal_revision conflict guard remains.

**Source:** [server/app/Http/Controllers/InstructorWorkspaceController.php:126](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/InstructorWorkspaceController.php:126), [server/app/Http/Controllers/InstructorWorkspaceController.php:150](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/InstructorWorkspaceController.php:150)

### F21 · P2 · Study target is saved without shaping learning
**Evidence:** Source verified
Preferences persist minutes; plan generator does not consume them. Notification opt-out actually works.
**Impact:** Setting has no visible educational effect.
**Recommendation:** Clarify whether target is a personal reminder or implement an approved duration-based daily slice.
**Acceptance:**
- Target survives reload.
- Actual effect explained.
- No invented study-time or recommendation claim.

**Source:** [server/app/Http/Controllers/LearningPreferencesController.php:8](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/LearningPreferencesController.php:8), [client/src/features/student/pages/Settings.jsx:41](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Settings.jsx:41), [server/app/Services/Learning/PersonalizedPathService.php:11](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:11)

### F22 · P2 · Student notifications lack contextual destination
**Evidence:** Source verified
Instructor action_url renders scoped links; student/admin variants show status only.
**Impact:** User must search for proposal feedback or remediation.
**Recommendation:** Add role-safe subject links and relevant context.
**Acceptance:**
- Feedback opens correct proposal.
- Remediation opens corresponding lesson and source checkpoint.
- Unread/pagination/opt-out remain correct.

**Source:** [client/src/features/student/pages/Notifications.jsx:64](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Notifications.jsx:64), [server/app/Notifications/LearningUpdate.php:7](C:/xampp/htdocs/skill_path_ai/server/app/Notifications/LearningUpdate.php:7)

### F23 · P2 · Trial/pricing promises lead to unavailable checkout
**Evidence:** Browser + source verified
Public pricing/registration advertise trial/paid offers; checkout honestly reports unavailable. Billing excluded.
**Impact:** Unsupported commercial expectations and dead-end action.
**Recommendation:** Align availability copy/CTAs; no Stripe implementation.
**Acceptance:**
- No activated trial/paid entitlement claimed without service.
- Availability known before CTA.
- No payment provider/schema/Docker added.

**Source:** [client/src/features/subscription/Pricing.jsx:8](C:/xampp/htdocs/skill_path_ai/client/src/features/subscription/Pricing.jsx:8), [client/src/features/subscription/Checkout.jsx:3](C:/xampp/htdocs/skill_path_ai/client/src/features/subscription/Checkout.jsx:3), [client/src/features/auth/pages/Register.jsx:215](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/Register.jsx:215)

### F24 · P2 · Registration policies are not navigable
**Evidence:** Browser + source verified
Terms/Privacy referenced as checkbox text without matching links/routes.
**Impact:** User cannot inspect referenced terms before agreeing.
**Recommendation:** Provide genuine accessible policy links/content and retain form data.
**Acceptance:**
- Both documents inspectable before submit.
- Consent error keyboard/screen-reader usable.
- Disposable registration/verification test follows approved content.

**Source:** [client/src/features/auth/pages/Register.jsx:51](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/Register.jsx:51), [client/src/App.jsx:58](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:58)

### F25 · P2 · Palette and action token ownership drift
**Evidence:** Source verified
index.css background #f7f6f1 and bg #f5f7fb differ from official #EFECE3. Global/workspace/feature CSS overlap; semantic and technology tokens already exist.
**Impact:** Inconsistency and cascade failures such as F07.
**Recommendation:** One semantic token contract mapped to official brand; scoped styling and shared action variants.
**Acceptance:**
- Official light palette mapping explicit.
- Dark equivalents meet contrast.
- Load order cannot override action text.
- Meaningful semantic/technology diversity retained.

**Source:** [client/src/index.css:5](C:/xampp/htdocs/skill_path_ai/client/src/index.css:5), [client/src/styles/WorkspaceUi.css:109](C:/xampp/htdocs/skill_path_ai/client/src/styles/WorkspaceUi.css:109)

### F26 · P3 · Decorative material needs selective restraint
**Evidence:** Browser + source verified
Auth has blur/glass/glow and repeated benefit decoration; some student pages repeat panels. Current instructor rows/admin strips are positive existing direction.
**Impact:** Decoration competes with educational content.
**Recommendation:** Glass for nav/overlays; opaque reading surfaces; standalone FA icons; justify each grouping.
**Acceptance:**
- No default icon wrapper.
- No blur on long learning/assessment/table content.
- Reduced motion/transparency usable.
- No generic blue-purple/fake-metric template introduced.

**Source:** [client/src/features/auth/auth.css:146](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/auth.css:146), [client/src/features/student/pages/SkillProfile.jsx:27](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/SkillProfile.jsx:27), [client/src/features/instructor/InstructorWorkspace.css:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/InstructorWorkspace.css:1)

### F27 · P2 · Legacy links discard selected entity
**Evidence:** Source verified
/quizzes/:quizId, /projects/:enrollmentId, /learn/:enrollmentId redirect generically. /lessons/:lessonId retains ID and guard.
**Impact:** Bookmarks/updates land on wrong context.
**Recommendation:** Preserve IDs in canonical destinations or explicitly retire unsupported aliases.
**Acceptance:**
- Supported old link opens intended permitted entity.
- Unknown/denied entity has recovery.
- No redirect causes extra mutations.

**Source:** [client/src/App.jsx:132](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:132), [client/src/App.jsx:140](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:140)

### F28 · P3 · Dead page candidates and runtime docs are stale
**Evidence:** Source verified
Old pages/Login/Register and subscription/Pages coexist with active feature pages. Runtime docs list implemented pipeline/citations/timer/instructor features as missing.
**Impact:** Maintenance/status can use obsolete evidence.
**Recommendation:** Trace import reachability, consolidate confirmed dead pages and refresh docs after review.
**Acceptance:**
- One authoritative route implementation.
- No working import/CSS removed blindly.
- Docs distinguish implementation/live validation/exclusions.

**Source:** [client/src/pages/Register.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/Register.jsx:1), [client/src/features/subscription/Pages/Pricing.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/subscription/Pages/Pricing.jsx:1), [docs/learning-ai-runtime.md:47](C:/xampp/htdocs/skill_path_ai/docs/learning-ai-runtime.md:47)

### F29 · P2 · Numbered homepage sequence is alphabetical
**Evidence:** Browser + source verified
Home numbers rootSkills(selected).slice(0,4); catalog sorts skill_tree by name. Observed Laravel preview API Security/Delivery/Git/HTTP is not curriculum start.
**Impact:** Preview falsely implies learning order.
**Recommendation:** Use ordered curriculum stages or an explicitly unordered technology overview.
**Acceptance:**
- First numbered steps match actual curriculum.
- Technology summary does not imply prerequisite order.

**Source:** [client/src/pages/Home.jsx:204](C:/xampp/htdocs/skill_path_ai/client/src/pages/Home.jsx:204), [server/app/Http/Controllers/LearningCatalogController.php:88](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/LearningCatalogController.php:88)

### F30 · P2 · Progress loses enrollment context and no-content meaning
**Evidence:** Source verified
Every enrollment Review learning plan link opens active plan. Zero-lesson path displays0% completion.
**Impact:** Paused card may open a different path; missing curriculum looks like learner failure.
**Recommendation:** Contextual read-only enrollment history and explicit no-assigned-content state.
**Acceptance:**
- Each card opens its own plan with explicit resume.
- No content is distinct from actual0% effort.
- Lesson completion distinct from mastery.

**Source:** [client/src/features/student/pages/ProgressPage.jsx:37](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/ProgressPage.jsx:37), [server/app/Http/Controllers/StudentPathController.php:18](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/StudentPathController.php:18)

### F31 · P2 · Admin totals hide curriculum coverage
**Evidence:** Source verified
Real management/counts exist, but no required-outcome content readiness overview; published totals can coexist with every current path empty.
**Impact:** Admin lacks actionable path availability evidence.
**Recommendation:** Derived per-path required leaf coverage and publication review checklist.
**Acceptance:**
- Exact missing outcomes and matching ready content visible.
- Video ready/published distinct from curriculum ready.
- No redundant readiness counters/schema by default.

**Source:** [client/src/features/admin/pages/Overview.jsx:21](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Overview.jsx:21), [client/src/features/admin/pages/LearningPaths.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/LearningPaths.jsx:1), [server/app/Models/Path.php:33](C:/xampp/htdocs/skill_path_ai/server/app/Models/Path.php:33)

### F32 · P2 · Demo SQL and changing data require provenance review
**Evidence:** Filesystem verified; row provenance unverified
Concurrent untracked server/database/demo_data.sql calls itself demo cohort. DB gained quizzes/draft lessons during audit; this audit executed no import and cannot attribute rows to that script.
**Impact:** Synthetic activity could be mistaken for real product completion.
**Recommendation:** Keep QA isolated; review provenance before data cleanup; do not delete records blindly.
**Acceptance:**
- No automatic demo import into real DB.
- Fixture and real evidence clearly identified.
- Any cleanup separately authorized and reversible.

**Source:** [server/database/demo_data.sql:1](C:/xampp/htdocs/skill_path_ai/server/database/demo_data.sql:1)

### F33 · P2 · Accessibility strengths need full state validation
**Evidence:** Source strengths verified; exhaustive validation pending
Skip links, labels, focus rules, status announcements, aria disclosure and reduced motion exist. No exhaustive assistive-tech/keyboard/all-page responsive pass.
**Impact:** Positive patterns do not establish conformance; F07 is an actual failure.
**Recommendation:** Validate role/page/state matrix including errors, dialogs, focus return and reflow.
**Acceptance:**
- Keyboard/focus and dialog return work.
- Field errors announced and values retained.
- Normal4.5:1/large3:1 contrast; WCAG AA target24px or spacing exception, product goal44px.
- 390/768/1440 and200% zoom in both themes; no color-only state.

**Source:** [client/src/components/ui/SharedUi.jsx:102](C:/xampp/htdocs/skill_path_ai/client/src/components/ui/SharedUi.jsx:102), [client/src/styles/WorkspaceUi.css:9](C:/xampp/htdocs/skill_path_ai/client/src/styles/WorkspaceUi.css:9)

### F34 · P2 · Lesson selection ignores difficulty and overrides gap priority
**Evidence:** Source verified
MasteryService computes weighted gap priority; generator then sorts by curriculum sequence and picks first ready published lesson ID. Path editor does validate prerequisites, a working safeguard.
**Impact:** Deterministic assignment falls short of documented adaptive selection.
**Recommendation:** Define prerequisite-safe priority and evidence/difficulty lesson matching explicitly.
**Acceptance:**
- Prerequisites stay before dependents.
- Within eligible stage use approved priority.
- Lesson choice explained by evidence not incidental ID.
- Deterministic/idempotent recommendations.

**Source:** [server/app/Services/Learning/PersonalizedPathService.php:19](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:19), [server/app/Services/Learning/PersonalizedPathService.php:22](C:/xampp/htdocs/skill_path_ai/server/app/Services/Learning/PersonalizedPathService.php:22), [server/app/Http/Controllers/Admin/PathController.php:196](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Admin/PathController.php:196)

### F35 · P2 · Transcript reading was removed during concurrent edits
**Evidence:** Latest source verified; post-edit browser untested
Latest independent edits remove transcript/summary from student LessonController.show and remove the teaching notes section from LessonPage. Original DOCX paragraph76 calls for video/transcript/tutor. Stored source still supports AI, but student reading access is no longer in this route.
**Impact:** A required reading modality disappears even though the new video/tutor workspace is clearer. This audit did not make the removal.
**Recommendation:** Confirm the intended product decision; retain an accessible on-demand transcript/notes surface without forcing full text into the initial video layout.
**Acceptance:**
- Authorized learner can read lesson transcript in an intentional disclosure/tab/drawer.
- No-media citation can offer relevant textual evidence.
- Preserve new playback errors/history retry and avoid exposing private internal metadata.

**Source:** [server/app/Http/Controllers/Student/LessonController.php:16](C:/xampp/htdocs/skill_path_ai/server/app/Http/Controllers/Student/LessonController.php:16), [client/src/features/student/pages/LessonPage.jsx:75](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LessonPage.jsx:75)

## 8. Complete page/route inventory and visual plan
Canonical pages, contextual variants, aliases, wildcard errors and query modes are included. Each source-only recommendation is a proposal, not a claimed observed screenshot defect.

### / · Public
Communicate adaptive product
**Inspection:** Browser + source
**Findings:** F23, F29
**Source:** [client/src/pages/Home.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/Home.jsx:1)
**Improvement:** Emphasize goal → assessment → adapted learning; curriculum-derived preview and truthful availability.
**Acceptance:**
- Numbering agrees with real curriculum and discovery CTA works.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /paths · Public/Student
Discover by career goal and technology
**Inspection:** Browser + source
**Findings:** F01, F02
**Source:** [client/src/pages/explore/ExplorePaths.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/explore/ExplorePaths.jsx:1)
**Improvement:** Keep filters/technology identities; show readiness and retain selected context.
**Acceptance:**
- Search, no-results, back-navigation and path selection preserve goal/context.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/explore · Public/Student
Discover by career goal and technology
**Inspection:** Browser + source
**Findings:** F01, F02
**Source:** [client/src/pages/explore/ExplorePaths.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/explore/ExplorePaths.jsx:1)
**Improvement:** Keep filters/technology identities; show readiness and retain selected context.
**Acceptance:**
- Search, no-results, back-navigation and path selection preserve goal/context.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /paths/:pathId · Public/Student
Inspect curriculum; pathId is a slug
**Inspection:** Browser + source
**Findings:** F01, F02
**Source:** [client/src/pages/explore/CatalogPathDetail.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/explore/CatalogPathDetail.jsx:1)
**Improvement:** Preserve useful Map/List; distinguish curriculum from personalized progress; explain placement/readiness.
**Acceptance:**
- Disclosure/list/map agree and next action reflects auth, current enrollment and availability.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/explore/:pathId · Public/Student
Inspect curriculum; pathId is a slug
**Inspection:** Browser + source
**Findings:** F01, F02
**Source:** [client/src/pages/explore/CatalogPathDetail.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/explore/CatalogPathDetail.jsx:1)
**Improvement:** Preserve useful Map/List; distinguish curriculum from personalized progress; explain placement/readiness.
**Acceptance:**
- Disclosure/list/map agree and next action reflects auth, current enrollment and availability.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /login · Auth
Sign in
**Inspection:** Browser forms/source; live submission untested
**Findings:** F26
**Source:** [client/src/features/auth/pages/Login.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/Login.jsx:1)
**Improvement:** Keep focused form and reduce decorative effects.
**Acceptance:**
- Correct role/intended allowed return; invalid credentials announced.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /register · Auth
Create account
**Inspection:** Browser forms/source; live submission untested
**Findings:** F23, F24, F26
**Source:** [client/src/features/auth/pages/Register.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/Register.jsx:1)
**Improvement:** Real policy links and accurate availability; explain verification.
**Acceptance:**
- Disposable registration retains invalid values and reaches verification with policies inspectable.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /forgot-password · Auth
Request recovery
**Inspection:** Browser forms/source; live submission untested
**Findings:** F33
**Source:** [client/src/features/auth/pages/ForgotPassword.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/ForgotPassword.jsx:1)
**Improvement:** Privacy-preserving confirmation and resend guidance.
**Acceptance:**
- Known/unknown email does not expose existence; separately verify real delivery.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /reset-password · Auth
Complete recovery
**Inspection:** Browser forms/source; live submission untested
**Findings:** F33
**Source:** [client/src/features/auth/pages/ResetPassword.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/ResetPassword.jsx:1)
**Improvement:** Explain invalid/expired tokens with fresh-request action.
**Acceptance:**
- Failure recoverable; success returns to sign-in.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /verify-email · Auth
Verify code
**Inspection:** Browser forms/source; live submission untested
**Findings:** F33
**Source:** [client/src/features/auth/pages/VerifyEmail.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/auth/pages/VerifyEmail.jsx:1)
**Improvement:** Clear destination/resend/error/role transition.
**Acceptance:**
- Wrong/expired/throttled code differentiated and verified redirect correct.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /pricing · Public
Commercial availability
**Inspection:** Browser + source
**Findings:** F23
**Source:** [client/src/features/subscription/Pricing.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/subscription/Pricing.jsx:1)
**Improvement:** Truthful unavailable offering; return to learning; no payment work.
**Acceptance:**
- No activated trial/paid entitlement or payment collection implied.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /checkout · Public
Commercial availability
**Inspection:** Browser + source
**Findings:** F23
**Source:** [client/src/features/subscription/Checkout.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/subscription/Checkout.jsx:1)
**Improvement:** Truthful unavailable offering; return to learning; no payment work.
**Acceptance:**
- No activated trial/paid entitlement or payment collection implied.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /onboarding · Student
Currently redirect
**Inspection:** Source
**Findings:** F01
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Reviewed resumable goal/path/placement journey.
**Acceptance:**
- Resume after refresh without duplicate activation.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /unauthorized · Contextual
Error recovery
**Inspection:** Source; each view untested
**Findings:** F33
**Source:** [client/src/pages/ErrorPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/ErrorPage.jsx:1)
**Improvement:** Role/context-specific recovery without redirect loops.
**Acceptance:**
- Back/sign-in/home works; SPA error screen alone is not HTTP status proof.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /forbidden · Contextual
Error recovery
**Inspection:** Source; each view untested
**Findings:** F33
**Source:** [client/src/pages/ErrorPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/ErrorPage.jsx:1)
**Improvement:** Role/context-specific recovery without redirect loops.
**Acceptance:**
- Back/sign-in/home works; SPA error screen alone is not HTTP status proof.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### * · Contextual
Error recovery
**Inspection:** Source; each view untested
**Findings:** F33
**Source:** [client/src/pages/ErrorPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/ErrorPage.jsx:1)
**Improvement:** Role/context-specific recovery without redirect loops.
**Acceptance:**
- Back/sign-in/home works; SPA error screen alone is not HTTP status proof.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/* · Contextual
Error recovery
**Inspection:** Source; each view untested
**Findings:** F33
**Source:** [client/src/pages/ErrorPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/ErrorPage.jsx:1)
**Improvement:** Role/context-specific recovery without redirect loops.
**Acceptance:**
- Back/sign-in/home works; SPA error screen alone is not HTTP status proof.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/* · Contextual
Error recovery
**Inspection:** Source; each view untested
**Findings:** F33
**Source:** [client/src/pages/ErrorPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/ErrorPage.jsx:1)
**Improvement:** Role/context-specific recovery without redirect loops.
**Acceptance:**
- Back/sign-in/home works; SPA error screen alone is not HTTP status proof.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/* · Contextual
Error recovery
**Inspection:** Source; each view untested
**Findings:** F33
**Source:** [client/src/pages/ErrorPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/pages/ErrorPage.jsx:1)
**Improvement:** Role/context-specific recovery without redirect loops.
**Acceptance:**
- Back/sign-in/home works; SPA error screen alone is not HTTP status proof.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard · Student
One next action
**Inspection:** Browser light/dark + source
**Findings:** F07, F12
**Source:** [client/src/features/student/StudentDashboard.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/StudentDashboard.jsx:1)
**Improvement:** Compact goal/evidence/reason/action hierarchy.
**Acceptance:**
- Primary action visible and readable before lower-value detail in both themes.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/path · Student
Personal progression and path switching
**Inspection:** Browser + source
**Findings:** F01, F03, F13
**Source:** [client/src/features/student/pages/LearningPaths.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LearningPaths.jsx:1)
**Improvement:** Skill/stage progression with mastered/remedial reasons; preserve switching confirmation.
**Acceptance:**
- Mastered pending work reconciled; true no-content state explained.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/lessons/:lessonId · Student
Video/transcript/contextual tutor
**Inspection:** Initial fixture browser inspection; concurrently revised video/tutor layout source-only, not post-edit browser verified
**Findings:** F15, F16, F35
**Source:** [client/src/features/student/pages/LessonPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/LessonPage.jsx:1)
**Improvement:** Preserve new video-first layout, playback/history retry and media-safe citations; restore intentional transcript reading, reliable progress saves and source fallback.
**Acceptance:**
- Playable citation seeks; no-media fallback honest; completion exposes real next step.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/assessment · Student
Placement/checkpoint, attempt and result (?attempt=)
**Inspection:** Browser save/refresh/submit/result + source
**Findings:** F01, F04, F05, F09, F10, F11
**Source:** [client/src/features/student/pages/AssessmentPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/AssessmentPage.jsx:1)
**Improvement:** Purpose-specific entry, focused attempt and explanatory result/expiry.
**Acceptance:**
- Eligibility, draft, deadline, confirmation and persistent result agree with server.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/skills · Student
Skill evidence/gaps
**Inspection:** Browser + source
**Findings:** F14
**Source:** [client/src/features/student/pages/SkillProfile.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/SkillProfile.jsx:1)
**Improvement:** Triage/filter rows with evidence and next actions.
**Acceptance:**
- Unassessed, below target and mastered understandable without color.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/progress · Student
Enrollment progress history
**Inspection:** Browser + source
**Findings:** F08, F30
**Source:** [client/src/features/student/pages/ProgressPage.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/ProgressPage.jsx:1)
**Improvement:** Separate completion/evidence and preserve enrollment context.
**Acceptance:**
- Each card opens its own plan; no-content not meaningful0%.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/projects · Student
Idea/revision/feedback
**Inspection:** Browser + source; new submission untested
**Findings:** F06, F08, F17, F18
**Source:** [client/src/features/student/pages/ProjectProposals.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/ProjectProposals.jsx:1)
**Improvement:** Current version + explicit prefilled revise + separated AI/human feedback.
**Acceptance:**
- Large curriculum contract valid; no implementation/repository claims.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/notifications · Student
Role-scoped updates
**Inspection:** Browser + source
**Findings:** F22
**Source:** [client/src/features/student/pages/Notifications.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Notifications.jsx:1)
**Improvement:** Contextual safe subject links, unread/pagination retained.
**Acceptance:**
- Mark-all/filters/opt-out accurate; each update opens allowed subject.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/notifications · Instructor
Role-scoped updates
**Inspection:** Source
**Findings:** F22
**Source:** [client/src/features/student/pages/Notifications.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Notifications.jsx:1)
**Improvement:** Contextual safe subject links, unread/pagination retained.
**Acceptance:**
- Mark-all/filters/opt-out accurate; each update opens allowed subject.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/notifications · Admin
Role-scoped updates
**Inspection:** Source
**Findings:** F22
**Source:** [client/src/features/student/pages/Notifications.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Notifications.jsx:1)
**Improvement:** Contextual safe subject links, unread/pagination retained.
**Acceptance:**
- Mark-all/filters/opt-out accurate; each update opens allowed subject.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/profile · Student
Account details
**Inspection:** Source; save untested
**Findings:** F33
**Source:** [client/src/features/student/pages/Profile.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Profile.jsx:1)
**Improvement:** Compact labeled form and save/validation feedback.
**Acceptance:**
- Server errors retain input; saved values survive reload.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/settings · Student
Preferences/account security
**Inspection:** Browser/source; sensitive changes untested
**Findings:** F21
**Source:** [client/src/features/student/pages/Settings.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/student/pages/Settings.jsx:1)
**Improvement:** Separate actual preference effects and protected security tasks.
**Acceptance:**
- No unsupported planning claim; safeguards and retry preserved.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor · Instructor
Actionable teaching queue
**Inspection:** Browser read views + source; mutations untested
**Findings:** F19, F31
**Source:** [client/src/features/instructor/InstructorWorkspace.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/InstructorWorkspace.jsx:1)
**Improvement:** Prioritize failed/ready media, assessment drafts and pending reviews.
**Acceptance:**
- Metrics open real filtered tasks.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/lessons · Instructor
Author lessons (?new=1/?edit=id)
**Inspection:** Browser read views + source; mutations untested
**Findings:** F02, F33
**Source:** [client/src/features/instructor/Lessons.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Lessons.jsx:1)
**Improvement:** Preserve recent rows/filter/editor; leaf identity/readiness and clear save errors.
**Acceptance:**
- Draft/edit/publish retains data and protects existing versions.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/resources · Instructor
Video processing
**Inspection:** Browser read views + source; mutations untested
**Findings:** F02
**Source:** [client/src/features/instructor/Lessons.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Lessons.jsx:1)
**Improvement:** Show version/stage/error and truthful content readiness.
**Acceptance:**
- Uploaded/queued/transcribing/refinement/index/ready/failure have next actions; retry idempotent.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/quizzes · Instructor
Write/generate/review/publish (?new=1/?edit=id)
**Inspection:** Browser read views + source; mutations untested
**Findings:** F19
**Source:** [client/src/features/instructor/Quizzes.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Quizzes.jsx:1)
**Improvement:** Keep manual editor/immutable publishing and add final generation outcome.
**Acceptance:**
- Failure visible; publish validates correct options/skill scope.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/students · Instructor
Learner evidence
**Inspection:** Browser read views + source; mutations untested
**Findings:** F20
**Source:** [client/src/features/instructor/Records.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Records.jsx:1)
**Improvement:** Relevant contextual learner evidence, correct responsibility scope.
**Acceptance:**
- Only authorized learners, including explicitly assigned empty-plan responsibility.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/projects · Instructor
Human proposal review
**Inspection:** Browser read views + source; mutations untested
**Findings:** F17, F18, F20
**Source:** [client/src/features/instructor/Records.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Records.jsx:1)
**Improvement:** Focused current revision + mandatory human feedback.
**Acceptance:**
- Approve/request changes protected against stale revision and visible to student.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /instructor/paths · Instructor
Curriculum reference
**Inspection:** Source
**Findings:** F02, F31
**Source:** [client/src/features/instructor/Records.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/instructor/Records.jsx:1)
**Improvement:** Contextual coverage without implying teacher curriculum edit permission.
**Acceptance:**
- Relevant path/readiness explained.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin · Admin
Operational overview
**Inspection:** Source; individual route browser coverage pending
**Findings:** F31
**Source:** [client/src/features/admin/pages/Overview.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Overview.jsx:1)
**Improvement:** Actionable curriculum exceptions; preserve recent strips/lists.
**Acceptance:**
- Published totals do not imply usable curriculum.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/users · Admin
All accounts
**Inspection:** Source; individual route browser coverage pending
**Findings:** F33
**Source:** [client/src/features/admin/pages/Users.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Users.jsx:1)
**Improvement:** Searchable directory/focused editor with role impact clear.
**Acceptance:**
- Filter/page/detail context retained; mutations separately verified.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/students · Admin
Student directory
**Inspection:** Source; individual route browser coverage pending
**Findings:** F33
**Source:** [client/src/features/admin/pages/Students.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Students.jsx:1)
**Improvement:** Role-specific account details and filters.
**Acceptance:**
- Only student scope; readable responsive records.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/instructors · Admin
Teaching accounts
**Inspection:** Actual directory + source
**Findings:** F33
**Source:** [client/src/features/admin/pages/Instructors.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Instructors.jsx:1)
**Improvement:** Preserve observed table/filter hierarchy, contextual owned content.
**Acceptance:**
- Name/role/status/verification/actions remain readable and keyboard accessible.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/curriculum · Admin
Curriculum shell
**Inspection:** Source; individual route browser coverage pending
**Findings:** F31
**Source:** [client/src/features/admin/pages/Curriculum.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Curriculum.jsx:1)
**Improvement:** Goals/paths/skills with coverage context.
**Acceptance:**
- Deep links/reload keep section location.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/curriculum/paths · Admin
Requirements/sequence
**Inspection:** Source; individual route browser coverage pending
**Findings:** F02, F31, F34
**Source:** [client/src/features/admin/pages/LearningPaths.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/LearningPaths.jsx:1)
**Improvement:** Prerequisite-safe leaf outcomes and coverage review.
**Acceptance:**
- Invalid order rejected, missing resources visible.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/curriculum/goals · Admin
Career goals
**Inspection:** Source; individual route browser coverage pending
**Findings:** F33
**Source:** [client/src/features/admin/pages/CareerGoals.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/CareerGoals.jsx:1)
**Improvement:** Compact validated form with contextual paths/icon picker.
**Acceptance:**
- Conflicts and validation recoverable; no decorative icon grid forced.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/curriculum/skills · Admin
Taxonomy/prerequisites
**Inspection:** Source; individual route browser coverage pending
**Findings:** F02, F34
**Source:** [client/src/features/admin/pages/Skills.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Skills.jsx:1)
**Improvement:** Parent versus assessable leaf, explicit dependency context.
**Acceptance:**
- Invalid hierarchy/cycle/leaf use diagnosed without loss.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/content · Admin
Lessons/media
**Inspection:** Source; individual route browser coverage pending
**Findings:** F02, F31
**Source:** [client/src/features/admin/pages/PlatformContent.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/PlatformContent.jsx:1)
**Improvement:** Versioned processing detail and leaf mapping review.
**Acceptance:**
- Legacy parent link identified, no guessed automatic remap.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/assessments · Admin
Placement/checkpoint authoring
**Inspection:** Source; individual route browser coverage pending
**Findings:** F01, F04, F19
**Source:** [client/src/features/admin/pages/Quizzes.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Quizzes.jsx:1)
**Improvement:** Explicit purpose/coverage and immutable submissions.
**Acceptance:**
- Exclusive path/skill target valid; student never receives correct flags.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/enrollments · Admin
Enrollment evidence
**Inspection:** Source; individual route browser coverage pending
**Findings:** F08, F30
**Source:** [client/src/features/admin/pages/Enrollments.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Enrollments.jsx:1)
**Improvement:** Contextual status/plan/evidence; completion separate.
**Acceptance:**
- Filters/detail open correct enrollment; active/paused not conflated with completion.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/projects · Admin
Proposal lifecycle
**Inspection:** Source; individual route browser coverage pending
**Findings:** F06, F17, F20
**Source:** [client/src/features/admin/pages/Projects.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Projects.jsx:1)
**Improvement:** AI/human/revision provenance and responsibility.
**Acceptance:**
- Current idea and feedback identifiable; excluded GitHub workflow absent.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/subscriptions · Admin
Unavailable billing
**Inspection:** Source; individual route browser coverage pending
**Findings:** F23
**Source:** [client/src/features/admin/pages/Subscriptions.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Subscriptions.jsx:1)
**Improvement:** Secondary honest availability state.
**Acceptance:**
- No fake revenue or payment service implied.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/analytics · Admin
Actual activity
**Inspection:** Source; individual route browser coverage pending
**Findings:** F31, F33
**Source:** [client/src/features/admin/pages/Analytics.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/features/admin/pages/Analytics.jsx:1)
**Improvement:** Real trends/accessibility counts plus readiness context.
**Acceptance:**
- 7/30/90-day empty states truthful and chart text equivalent works.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /dashboard/goals · Alias
Redirect to /dashboard/explore
**Inspection:** Source
**Findings:** F28
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /assessment/initial · Alias
Redirect to /dashboard/assessment
**Inspection:** Source
**Findings:** F28
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /learn/:enrollmentId · Alias
Redirect to /dashboard/path
**Inspection:** Source
**Findings:** F27
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /quizzes/:quizId · Alias
Redirect to /dashboard/assessment
**Inspection:** Source
**Findings:** F27
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /skills · Alias
Redirect to /dashboard/skills
**Inspection:** Source
**Findings:** F28
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /projects/:enrollmentId · Alias
Redirect to /dashboard/projects
**Inspection:** Source
**Findings:** F27
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /settings · Alias
Redirect to /dashboard/settings
**Inspection:** Source
**Findings:** F28
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/paths · Alias
Redirect to /admin/curriculum/paths
**Inspection:** Source
**Findings:** F28
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/goals · Alias
Redirect to /admin/curriculum/goals
**Inspection:** Source
**Findings:** F28
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /admin/skills · Alias
Redirect to /admin/curriculum/skills
**Inspection:** Source
**Findings:** F28
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Normalize only supported compatibility links, preserving context.
**Acceptance:**
- Entity-specific aliases keep intended identity and authorization.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

### /lessons/:lessonId · Student alias
Guarded compatibility lesson
**Inspection:** Source
**Findings:** F27
**Source:** [client/src/App.jsx:1](C:/xampp/htdocs/skill_path_ai/client/src/App.jsx:1)
**Improvement:** Keep supported ID-preserving alias or normalize.
**Acceptance:**
- Same allowed lesson opens; unknown ID recoverable.
- Check loading, honest empty state, recoverable error, keyboard focus, field validation where relevant and narrow viewport; preserve real API data.

## 9. API and service integration inventory
Full registered Laravel method/URI/action/middleware inventory: [laravel-routes.json](laravel-routes.json). Includes framework/Fortify routes; existence is not completion.
- Public: catalog goals/paths/slug detail.
- Auth/shared: Fortify login/register/logout/recovery/profile/security, verification, CSRF, user, preferences, notification list/read, media signature/verify/authorized playback.
- Student: dashboard/skills/path list+activation; lesson+progress; tutor history/answer; assessment list/start/show/draft/submit; project ideas read/write.
- Instructor: overview/skills/paths; owned lesson list/detail/create/update/process; quiz list/detail/create/update/generate; scoped learners/proposals/review.
- Admin: accounts; goals; skills/prerequisites; path templates/requirements; lessons/process/index; assessments/submissions; enrollments/projects/statistics/icons.
- FastAPI: GET /health,/health/live,/health/ready; authenticated POST /internal/v1/tutor/answer,/internal/v1/lessons/index,/internal/v1/quizzes/generate,/internal/v1/proposals/review,/internal/v1/processing/lessons; GET /internal/v1/processing/lessons/{lesson_id}/{version}.
- Python boundaries: transcript/chunk/embed/versioned Qdrant index; retrieval/context/LLM/safe response; video durable processing coordinator; structured quiz/proposal output. Laravel owns identity/evidence/queues.
The early empty instructor group and /api/test-verified are housekeeping candidates, not evidence later working instructor routes are missing.

## 10. Proposed information architecture / sitemap

### Public
- Home
- Paths by goal → curriculum detail
- Sign in/register → verify/recover
- Truthful availability and policy documents

### Student
- Today: goal, evidence and one next step
- My path: skills, progression, placement/checkpoint results
- Learn: video, transcript and contextual tutor
- Project idea: current version, revise, AI suggestions, human feedback
- Progress: enrollment history and approved completion conditions
- Notifications/profile/settings

### Instructor
- Actionable overview
- Lessons / video processing
- Assessments: drafts, generation requests, published
- Authorized learner evidence
- Proposal review and revision context
- Curriculum reference / notifications

### Admin
- Overview: curriculum readiness and exceptions
- People: users/students/instructors
- Curriculum: goals/skills/prerequisites/paths/coverage
- Content: lessons/processing/placement/checkpoints
- Activity: enrollments/proposals
- Platform: actual analytics/notifications; billing availability secondary

## 11. Design system and responsive/accessibility contract

### Brand
Preserve primary #4A70A9, secondary #8FABD4, background #EFECE3, surface #FFFFFF, neutral #D5D9DC. Accessible interaction aliases and dark semantic equivalents require measured contrast.

### Semantic diversity
Keep existing success/warning/error/info and technology/category/chart tokens. Recognizable HTML/CSS/JS/React/Laravel/Python/Git logos or FA brands; text/icon status alongside color. Do not paint every metric blue.

### Material
Selective Liquid Glass on navigation, floating controls, popovers/dialogs; opaque reading, assessment, table and video surfaces. Restrained radius/elevation; reduced-motion/transparency fallbacks.

### Icons
Standalone Font Awesome by default; wrappers only for functional icon buttons, selected states, avatars or accessibility. No emoji substitutes or forced icon per heading.

### Typography and spacing
Deliberate hierarchy and8px spacing rhythm with4px subdivisions as a proposal. Task-specific density; compact student greeting, readable long text, operational rows. Avoid giant type and empty vertical space.

### Primitives
Shared Action owns foreground/background; Field/Notice/EmptyState/Table/Disclosure/Dialog/Status own validation/loading/error/focus. Feature-specific composition on shared tokens, no identical dashboard for unrelated roles.

### Responsive
390×844,768×1024,1440×1000 and200% zoom; compact student navigation, focused attempt, intentional mobile tutor drawer/tab, responsive tables retain row context.

## 12. Clean architecture constraints
- Retain React/Laravel/FastAPI and existing axios/Sanctum transport. React calls Laravel; private AI credentials never become Vite variables.
- Thin controllers and explicit application policies for placement eligibility, plan reconciliation, remediation and completion. Purpose/evidence come from server DTOs, not title guessing in React.
- Preserve transactions/locks, private answer keys, immutable snapshots, proposal revision/content-version guards, queue idempotency and durable artifacts.
- Canonical leaf identity across path, lesson, quiz and mastery. Validate boundaries rather than patching mapping errors in presentation.
- Derive coverage/gaps/readiness/completion when possible. A persistent generation request/history needs a lifecycle requirement and existing-storage review before a migration.
- Consolidate CSS ownership gradually; retain useful instructor rows, admin strips, public Map/List and real integrations.
- Rule-focused and cross-service contract tests with isolated data, not demo imports to simulate completion.

## 13. Prioritized roadmap

### Phase 1 · Restore educational contract
**Order:** F02 → F01/F04 → F03/F05 → F06/F20 → F08; F07 independent immediate action after approval.
**Deliverable:** Leaf content/readiness; resumable placement; reconciled mastered work; documented checkpoint rule; supported proposal contract; approved completion definition.
**Exit criterion:** Prepared disposable curriculum traverses the approved whole journey; second path reuses prior evidence; current largest curriculum proposal contract succeeds.

### Phase 2 · Make learning and authoring understandable
**Order:** F09/F10/F13/F14/F34 → F15/F16/F35 → F17/F18/F19 → F11/F12/F25/F29/F30/F31; public F23/F24.
**Deliverable:** Distinct student overview, personal progression, focused assessment/result, video/tutor workspace, revision editor, reliable content lifecycle and admin readiness.
**Exit criterion:** Affected pages verified in normal/loading/empty/error/permission/expired states as applicable, both themes,390/768/1440 and keyboard.

### Phase 3 · Consolidate consistency and evidence
**Order:** F21/F22/F26/F27/F28/F32/F33.
**Deliverable:** Truthful preferences, contextual notifications, supported aliases, tokens/components, docs and isolated data provenance.
**Exit criterion:** Route matrix reviewed; accessibility sweep recorded; no mock substitution, excluded integration or unrelated infrastructure/model optimization.

## 14. Review decisions / validation remaining
- Approve completion definition for idea-only scope; no code execution or implementation certification implied.
- Retain original two-wrong checkpoint rule unless a documented alternative is explicitly approved.
- Define project outcome coverage for curricula above100 leaves; no silent truncation.
- Specify expiry, attempt consumption and trustworthy historical result recovery.
- Review proposed flow/page plan before source changes; prepare real curriculum coverage before complete live validation.

No application source modifications in this audit. No Docker, Stripe, GitHub runner, schema migration, new framework or unrelated AI performance work.
A standalone HTML report is provided because a managed Canvas directory for the correct checkout was not mapped in this session. No unrelated managed project path was guessed or modified.
