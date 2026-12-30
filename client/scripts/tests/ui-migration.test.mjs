import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { createServer } from "vite";

// Transform the application's JSX without opening a port or running effects.
let vite, AuthContext, ThemeContext;
const load = (file) => vite.ssrLoadModule("/src/" + file);
before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL("../../", import.meta.url)),
    server: { middlewareMode: true, watch: null, hmr: false },
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    logLevel: "error",
  });
  ({ AuthContext } = await load("context/AuthContext.js"));
  ({ ThemeContext } = await load("hooks/useTheme.js"));
});
after(async () => vite?.close());

test("API requests use the current interface language without recreating the client", async () => {
  const { default: api } = await load("features/services/api.js");
  const previous = globalThis.document;
  const adapter = async (config) => ({ status: 200, config, data: config.headers.get("Accept-Language") });
  try {
    globalThis.document = { documentElement: { lang: "ar" } };
    assert.equal((await api.get("/api/session", { adapter })).data, "ar");
    globalThis.document.documentElement.lang = "en";
    assert.equal((await api.get("/api/session", { adapter })).data, "en");
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test("language switch name includes the visible target and processing group is localized", async () => {
  const { LanguageContext, translations } = await load("hooks/useLanguage.js");
  const { default: Switch } = await load("components/ui/LanguageToggle.jsx");
  const { default: Processing } = await load("features/learning/components/LessonProcessingState.jsx");
  for (const language of ["ar", "en"]) {
    const html = renderToStaticMarkup(h(LanguageContext.Provider, { value: { language, t: translations[language] } },
      h(Switch), h(Processing, { lesson: { processing_stage: "transcription", transcription_progress: 37 } })));
    assert.match(html, language === "ar" ? /aria-label="EN · English">EN/ : /aria-label="ع · العربية">ع/);
    assert.match(html, /role="group" aria-label=/);
    assert.match(html, language === "ar" ? /تحويل الصوت إلى نص 37%/ : /Speech transcription 37%/);
  }
});

test("English and Arabic catalog maps label list view and optional outcomes", async () => {
  const { LanguageContext, translations } = await load("hooks/useLanguage.js");
  const { default: PathRoadmap } = await load("pages/explore/PathRoadmap.jsx");
  const modules = [{ roots: [], title: "HTML", skills: [{ id: 1, name: "Forms", is_required: false }] }];
  for (const language of ["ar", "en"]) {
    const html = renderToStaticMarkup(h(LanguageContext.Provider, { value: { language, t: translations[language] } },
      h(PathRoadmap, { modules, hasSequence: true })));
    assert.match(html, language === "ar" ? /عرض الخريطة.*قائمة.*اختيارية/ : /Roadmap view.*List.*Optional/);
  }
});

async function render(file, props = {}, url = "/", role = null, component = "default") {
  const module = await load(file + ".jsx");
  const routePath = url.split("?")[0].replace(/\/web$/, "/:pathId").replace(/lessons\/1$/, "lessons/:lessonId").replace("/billing/success", "/billing/:result");
  const user = role && { name: "Test User", role, email: "sample@example.test", email_verified_at: url === "/verify-email" ? null : "2026-01-01" };
  return renderToStaticMarkup(
    h(MemoryRouter, { initialEntries: [url] },
      h(AuthContext.Provider, { value: { user, loading: false } },
        h(ThemeContext.Provider, { value: { theme: "light" } },
          h(Routes, null, h(Route, { path: routePath, element: h(module[component], props) }))))),
  );
}

test("home renders an operable learning scene and public catalog link", async () => {
  const html = await render("pages/Home");
  assert.equal(html.match(/role="button"[^>]*aria-label="Explore /g)?.length, 7);
  assert.match(html, /Pause animations/);
  assert.doesNotMatch(html, /corbel-hero-preview|corbel-preview-metrics|Interactive workspace preview/);
  assert.match(html, /<div class="scene"/);
  assert.equal(html.match(/class="sceneCanvas"/g)?.length, 1);
  assert.equal(html.match(/id="paths"/g)?.length, 1);
  assert.doesNotMatch(html, /Build your first portfolio|Filter architecture projects|project-roadmap/);
  assert.match(html, /id="tutor"[\s\S]*id="faq"/);
  assert.doesNotMatch(html, /Build a lesson planner|live-journey|Next milestone/);
  assert.match(html, /href="\/paths"/);
  assert.equal(html.match(/<h1\b/g)?.length, 1);
});

test("public layout uses the shared Corbel design shell", async () => {
  const html = await render("layouts/PublicLayout");
  assert.match(html, /class="app-shell corbel-site"/);
  assert.match(html, /aria-label="Main navigation"/);
});

test("login keeps credential fields and account recovery", async () => {
  const html = await render("features/auth/pages/Login", {}, "/login");
  assert.match(html, /type="email"/);
  assert.match(html, /type="password"/);
  assert.match(html, /href="\/forgot-password/);
});

test("sign-in restores learning links for students and keeps other roles on their home page", async () => {
  const { afterSignIn } = await load("features/auth/pathIntent.js");
  const lesson = { pathname: "/lessons/8", search: "?resume=1", hash: "#lesson-tutor" };
  assert.equal(afterSignIn("student", lesson), "/dashboard/lessons/8?resume=1#lesson-tutor");
  assert.equal(afterSignIn("admin", lesson), "/admin");
  assert.equal(afterSignIn("student", { pathname: "/dashboard/assessment", search: "?attempt=4&unrelated=1" }),
    "/dashboard/assessment?attempt=4");
  assert.equal(afterSignIn("student", { pathname: "//example.test" }), "/dashboard");
  assert.equal(afterSignIn("student", null, { path: "web", goal: "3" }), "/dashboard/onboarding?path=web&goal=3");
});

test("trial and checkout controls reflect actual eligibility", async () => {
  const data = { plan: "trial_available", currency: "USD", amount: 1500, trial_days: 7,
    trial_lessons: 3, trial_tutor_limit: 2, pro_tutor_limit: 5, checkout_configured: true };
  const file = "features/subscription/PlanChoices";
  const html = await render(file, { data });
  assert.match(html, /Start free trial/);
  assert.match(html, /Choose Pro/);
  const blocked = await render(file, { data: { ...data, plan: "paid" }, checkoutBlocked: true });
  assert.doesNotMatch(blocked, /Start free trial|Choose Pro/);
  assert.match(blocked, /awaiting confirmation/);
});

test("the same path card preserves each enrollment context", async () => {
  const paths = [{ slug: "web", title: "Web development", skills: [] }];
  for (const basePath of ["/choose-path", "/paths", "/dashboard/explore"]) {
    const html = await render("pages/explore/PathSelector", { paths, basePath });
    assert.ok(html.includes('href="' + basePath + '/web"'));
    assert.match(html, /aria-pressed="true"/);
    assert.equal(html.match(/<article\b/g)?.length, 1);
    assert.match(html, /<article class="pathFeature" aria-live="polite"/);
  }
});

for (const [role, url] of [["student", "/dashboard"], ["instructor", "/instructor"], ["admin", "/admin"]]) {
  test(role + " navigation only offers its own workspace", async () => {
    const html = await render("layouts/Workspace", { role }, url, role);
    assert.equal(html.includes(" student-workspace "), role === "student");
    assert.equal(html.includes('aria-label="Continue learning"'), role === "student");
    assert.ok(html.includes('href="' + url + '"'));
    assert.match(html, /aria-keyshortcuts="\/"/);
    assert.match(html, /aria-current="page"/);
    for (const other of ["/dashboard", "/instructor", "/admin"].filter(item => item !== url)) {
      assert.ok(!html.includes('href="' + other + '/'));
    }
  });
}

test("roadmap paginates long stages and keeps skill state visible", async () => {
  const skills = Array.from({ length: 9 }, (_, id) => ({
    id, name: "Skill " + id, state: id ? "unassessed" : "mastered", prerequisites: [],
  }));
  const stages = new Map([["Foundations", skills]]);
  const html = await render("features/student/components/RoadmapBoard", { stages });
  assert.equal(html.match(/<option\b/g)?.length, 2);
  assert.equal(html.match(/class="skillNode /g)?.length, 8);
  assert.match(html, /Target reached/);
  assert.match(html, /Not assessed/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("placement renders a saved answer and both progress indicators", async () => {
  const initial = { id: 1, title: "Skills", purpose: "placement", draft_answers: { 8: 12 },
    questions: [{ id: 8, text: "Which?", options: [{ id: 12, text: "First" }] }],
    server_now: "2026-01-01T00:00:00Z", expires_at: "2026-01-01T00:15:00Z" };
  const html = await render("features/student/components/AssessmentAttempt", { initial });
  assert.match(html, /type="radio"[^>]*checked/);
  assert.equal(html.match(/role="progressbar"/g)?.length, 2);
  assert.match(html, /1 of 1 answered/);
});

test("Arabic and English quiz results respect the saved threshold without rounding a failure up", async () => {
  const { ResultSummary } = await load("features/student/components/AssessmentResults.jsx");
  const { LanguageContext, translations } = await load("hooks/useLanguage.js");
  const renderResult = (language, earned, passed) => renderToStaticMarkup(
    h(LanguageContext.Provider, { value: { language, t: translations[language] } },
      h(MemoryRouter, null, h(ResultSummary, {
        attempt: { id: 1, purpose: "checkpoint", enrollment_id: 2 },
        result: { earned, total: 1000, score: earned / 1000, passed, passing_score: 85 },
        resource: { data: { enrollment_id: 2, journey: {
          step: "learning", lesson_id: 9, lesson_title: "HTML", href: "/dashboard/lessons/9",
        } } },
      }))),
  );
  for (const language of ["en", "ar"]) {
    const below = renderResult(language, 849, false);
    assert.match(below, /84\.9%/);
    assert.match(below, language === "ar" ? /أقل من درجة النجاح/ : /Below the passing score/);
    const exact = renderResult(language, 850, true);
    assert.match(exact, language === "ar" ? /ناجح/ : /Passed/);
    assert.match(exact, language === "ar" ? /درجة النجاح 85%/ : /Passing score 85%/);
    assert.match(exact, language === "ar" ? /الدرس التالي · HTML/ : /Next lesson · HTML/);
    assert.match(exact, /href="\/dashboard\/lessons\/9"/);
  }
});

test("Arabic student dashboard keeps the recommended lesson and resume time in either theme", async () => {
  const { DashboardNextStep } = await load("features/student/StudentDashboard.jsx");
  const { LanguageContext, translations } = await load("hooks/useLanguage.js");
  const data = {
    journey: { step: "learning", lesson_id: 42, href: "/dashboard/lessons/42" },
    next_lesson: { id: 42, title: "React", duration_seconds: 180, resume_at: 61 },
  };
  for (const theme of ["light", "dark"]) {
    const html = renderToStaticMarkup(h(LanguageContext.Provider, { value: { language: "ar", t: translations.ar } },
      h(MemoryRouter, null, h(DashboardNextStep, { data, theme }))));
    assert.match(html, /متابعة من 1:01/);
    assert.match(html, /اسأل المعلّم الذكي/);
    assert.match(html, /href="\/dashboard\/lessons\/42"/);
    assert.doesNotMatch(html, /Resume at|Next lesson/);
  }
});

test("quiz review shows the student's chosen answers and a way back to skipped questions", async () => {
  const questions = [
    { id: 8, text: "Choose a language", options: [{ id: 12, text: "Python" }, { id: 14, text: "Java" }] },
    { id: 9, text: "Choose a tool", options: [{ id: 11, text: "Git" }] },
  ];
  const html = await render("features/student/components/AssessmentAttempt",
    { questions, answers: { 8: 12 }, unanswered: [1] }, "/dashboard/assessment", "student", "AnswerReview");
  assert.match(html, /Python/);
  assert.doesNotMatch(html, /Java|Git/);
  assert.match(html, /Change answer to question 1/);
  assert.match(html, /Answer question 2/);
  assert.match(html, /Go to first unanswered/);
});

test("skill quiz results link to assigned practice only for the current enrollment", async () => {
  const attempt = { id: 47, purpose: "checkpoint", enrollment_id: 5 };
  const journey = { step: "learning", lesson_source: "remedial", lesson_id: 8, lesson_title: "CSS Grid", href: "/dashboard/lessons/8" };
  const summary = (enrollment_id) => render("features/student/components/AssessmentResults", {
    attempt, result: { score: 0.4, earned: 2, total: 5 }, resource: { data: { enrollment_id, journey } },
  }, "/dashboard/assessment", "student", "ResultSummary");
  assert.match(await summary(5), /href="\/dashboard\/lessons\/8"/);
  assert.doesNotMatch(await summary(1), /CSS Grid/);
});

test("placement history stays reviewable and links only to the current enrollment's lesson", async () => {
  const file = "features/student/components/AssessmentResults";
  const attempt = { id: 12, purpose: "placement", enrollment_id: 3, submitted_at: "2026-12-16" };
  const result = { score: 0, earned: 0, total: 4 };
  const journey = { step: "learning", lesson_id: 9, href: "/dashboard/lessons/9", placement_attempt_id: 12 };
  const summary = (enrollment_id, step) => render(file, {
    attempt, result, resource: { data: { enrollment_id, journey: step } },
  }, "/dashboard/assessment", "student", "ResultSummary");
  const html = await summary(3, journey);
  assert.match(html, /Placement completed/);
  assert.match(html, /href="\/dashboard\/lessons\/9"/);
  assert.doesNotMatch(html, /Continue placement|Start placement/);
  assert.doesNotMatch(await summary(4, journey), /Continue to video lesson/);
  const waiting = await summary(3, { step: "missing_curriculum", detail: "Waiting for lessons" });
  assert.match(waiting, /Waiting for lessons/);
  assert.doesNotMatch(waiting, /Continue to video lesson|Start placement/);
});

test("only new mastery receives the achievement animation", async () => {
  const skill = { target: 0.7, mastery_after: 0.8, measured: 0.8, gap_after: 0 };
  const result = { score: 0.8, earned: 4, total: 5, skill_changes: [
    { ...skill, skill_id: 1, previous: 0.6 }, { ...skill, skill_id: 2, previous: 0.9 },
  ] };
  const html = await render("features/student/components/AssessmentResults", { result });
  assert.equal(html.match(/gainedTile/g)?.length, 1);
  assert.match(html, /80%/);
});

test("first selection warns students before locking their path and handles a second tab", async () => {
  const html = await render("pages/explore/CatalogPathDetail", { slug: "web", title: "Web" }, "/choose-path/web", "student", "JoinPath");
  assert.match(html, /cannot switch after confirming/);
  assert.match(html, /Choose this path/);
  const { pathActivationError } = await load("features/services/catalogService.js");
  const error = pathActivationError({ response: { status: 409, data: { reason: "path_already_selected" } } });
  const feedback = await render("features/student/components/PathActivationFeedback", { error }, "/choose-path/web", "student");
  assert.match(feedback, /href="\/dashboard\/path"/);
  assert.doesNotMatch(feedback, /Review learning access/);
});

test("admin and instructor assessment generators expose the question count before submission", async () => {
  const admin = await render("features/admin/pages/Quizzes", {}, "/admin/assessments", "admin");
  assert.match(admin, /href="[^"]*view=generate"/);
  for (const [file, url, role] of [
    ["features/admin/pages/Quizzes", "/admin/assessments?view=generate", "admin"],
    ["features/instructor/Quizzes", "/instructor/quizzes?generate=1", "instructor"],
  ]) {
    const html = await render(file, {}, url, role);
    assert.match(html, /Number of questions/);
    assert.match(html, /<input[^>]*min="1"[^>]*max="40"[^>]*step="1"[^>]*value="20"/);
    assert.match(html, /Generate questions<\/button>/);
  }
});

test("admins can open the instructor form from the overview and directory", async () => {
  const overview = await render("features/admin/pages/Overview", {}, "/admin", "admin");
  assert.match(overview, /Add instructor/);
  assert.match(overview, /href="\/admin\/instructors"/);
  for (const [page, url] of [["Overview", "/admin?add=1"], ["Instructors", "/admin/instructors?add=1"]]) {
    const html = await render("features/admin/pages/" + page, {}, url, "admin");
    assert.match(html, /aria-label="Create instructor account"/);
    for (const field of ["name", "email", "password", "password_confirmation"]) assert.ok(html.includes(`name="${field}"`));
    assert.equal(html.match(/type="password"/g)?.length, 2);
    assert.match(html, /Create instructor<\/button>/);
  }
});

test("lesson distribution distinguishes filtered links from aggregate counts", async () => {
  const rows = [["Published", 3, "/instructor/lessons?filter=published"], ["Unpublished", 2]];
  const html = await render("components/ui/OverviewFeature", { rows, total: 5 }, "/", null, "LessonDistribution");
  assert.equal(html.match(/<a /g)?.length, 1);
  assert.match(html, /filter=published/);
  assert.match(html, /Unpublished<b>2/);
});

// These mounts exercise the initial form, pending or empty state, without requests.
const screens = [
  ["public", null, [
    ["layouts/PublicLayout", "/"], ["pages/ServiceInformation", "/service-information"],
    ["pages/ServiceInformation", "/privacy-information", { privacy: true }],
    ["pages/explore/ExplorePaths", "/paths"], ["pages/explore/CatalogPathDetail", "/paths/web"],
    ["features/auth/pages/Register", "/register"], ["features/auth/pages/ForgotPassword", "/forgot-password"],
    ["features/auth/pages/ResetPassword", "/reset-password"], ["features/subscription/Pricing", "/pricing"],
    ["features/subscription/Checkout", "/checkout"], ["pages/ErrorPage", "/missing"],
    ["pages/ErrorPage", "/unauthorized", { status: 401 }], ["pages/ErrorPage", "/forbidden", { status: 403 }],
  ]],
  ["student", "student", [
    ["features/auth/pages/VerifyEmail", "/verify-email"],
    ["features/subscription/BillingPage", "/choose-plan", { choosePlan: true }],
    ["features/subscription/BillingPage", "/manage-plan", { standalone: true }],
    ["pages/explore/ExplorePaths", "/choose-path", { firstPath: true, basePath: "/choose-path" }],
    ["features/subscription/BillingPage", "/billing/success", { standalone: true }],
    ["pages/explore/CatalogPathDetail", "/choose-path/web", { firstPath: true }],
    ["pages/explore/CatalogPathDetail", "/dashboard/explore/web", { dashboard: true }],
    ["pages/explore/ExplorePaths", "/dashboard/explore", { basePath: "/dashboard/explore" }],
    ["features/student/pages/LessonPage", "/lessons/1"],
    ["features/student/StudentDashboard", "/dashboard"], ["features/subscription/BillingPage", "/dashboard/billing"],
    ...Object.entries({
      Onboarding: "onboarding", LearningPaths: "path", LessonPage: "lessons/1", SkillProfile: "skills",
      ProgressPage: "progress", AssessmentPage: "assessment", ProjectProposals: "projects",
      Settings: "settings", Profile: "profile", Notifications: "notifications",
    }).map(([file, segment]) => ["features/student/pages/" + file, "/dashboard/" + segment]),
  ]],
  ["instructor", "instructor", [
    ["features/instructor/InstructorWorkspace", "/instructor"], ["features/instructor/Lessons", "/instructor/lessons"],
    ["features/instructor/Lessons", "/instructor/resources", { resourcesOnly: true }],
    ["features/instructor/Quizzes", "/instructor/quizzes"],
    ...["paths", "projects", "students"].map(section => ["features/instructor/Records", "/instructor/" + section, { section }]),
    ["features/student/pages/Notifications", "/instructor/notifications", { instructor: true }],
  ]],
  ["admin", "admin", [
    ...Object.entries({
      Overview: "", Users: "users", Instructors: "instructors", Students: "students", Curriculum: "curriculum",
      LearningPaths: "curriculum/paths", Readiness: "curriculum/readiness", CareerGoals: "curriculum/goals",
      Skills: "curriculum/skills", PlatformContent: "content", Quizzes: "assessments",
      PlacementAssessments: "placement-assessments", Enrollments: "enrollments", Projects: "projects",
      Subscriptions: "subscriptions", Analytics: "analytics",
    }).map(([file, segment]) => ["features/admin/pages/" + file, "/admin/" + segment]),
    ["features/student/pages/Notifications", "/admin/notifications"],
  ]],
];
for (const [area, role, pages] of screens) {
  for (const [file, url, props] of pages) {
    test(area + " screen mounts at " + url, async () => {
      const html = await render(file, props, url, role);
      assert.ok(html.length > 0);
      assert.doesNotMatch(html, /(?:href|src)="[^"]*(?:undefined|NaN)"/);
    });
  }
}

test("resuming an assessment falls back to the first unanswered question", async () => {
  const { resumeQuestion } = await load("features/student/resumeQuestion.js");
  const attempt = { id: 42, questions: [{ id: 7 }, { id: 9 }, { id: 12 }], draft_answers: { 7: 91 } };
  assert.equal(resumeQuestion(attempt), 1);
  assert.equal(resumeQuestion(attempt, "12"), 2);
  assert.equal(resumeQuestion(attempt, "999"), 1);
  assert.equal(resumeQuestion({ ...attempt, draft_answers: { 7: 91, 9: 1, 12: 50 } }), 2);
});

test("an active assessment keeps the resume shortcut out of the focused workspace", async () => {
  const html = await render("layouts/Workspace", { role: "student" }, "/dashboard/assessment?attempt=12", "student");
  assert.match(html, /assessment-focus/);
  assert.doesNotMatch(html, /continueLearning/);
});

test("completed lesson follows the server plan and never links back to itself", async () => {
  const action = (journey) => render("features/student/pages/LessonPage", { journey, lessonId: "7" }, "/dashboard/lessons/7", "student", "NextLessonAction");
  const lesson = await action({ lesson_id: 12, lesson_title: "Grid", href: "/dashboard/lessons/12" });
  assert.match(lesson, /href="\/dashboard\/lessons\/12"/);
  assert.match(lesson, /Next lesson · Grid/);
  assert.match(await action({ title: "Checkpoint", href: "/dashboard/assessment?quiz=4" }), /assessment\?quiz=4/);
  assert.match(await action({ lesson_id: 7, href: "/dashboard/lessons/7" }), /View roadmap/);
});

test("lesson completion offers related quizzes without duplicating the recommended quiz", async () => {
  const action = (journey) => render("features/student/pages/LessonPage", {
    journey, lessonId: "7", skillQuizzes: "/dashboard/assessment?skill=3",
  }, "/dashboard/lessons/7", "student", "NextLessonAction");
  assert.match(await action({ lesson_id: 12, lesson_title: "Grid", href: "/dashboard/lessons/12" }), /assessment\?skill=3/);
  const quiz = await action({ step: "checkpoint", href: "/dashboard/assessment?quiz=5" });
  assert.match(quiz, /View skill quiz/);
  assert.doesNotMatch(quiz, /assessment\?skill=3/);
});

test("a running quiz takes priority over the dashboard video and its tutor", async () => {
  const journey = { step: "learning", lesson_id: 4, href: "/dashboard/lessons/4" };
  const lesson = { id: 4, title: "CSS", duration_seconds: 600, resume_at: 83 };
  const card = (step) => render("features/student/LearnerWorkspace", { journey: step, lesson },
    "/dashboard", "student", "LearnerNextStep");
  assert.match(await card(journey), /Resume at 1:23/);
  const running = await card({ ...journey, resume_href: "/dashboard/assessment?attempt=25" });
  assert.match(running, /assessment\?attempt=25/);
  assert.match(running, /Resume quiz/);
  assert.doesNotMatch(running, /lesson-tutor|lessons\/4/);
});

test("tutor replies keep Arabic and code readable, escape markup and link only current video sources", async () => {
  const message = {
    role: "assistant",
    content: "شرح **المثال** مع `const`\n\n```js\nconst tag = '<script>';\n```",
    sources: [{ start: 65, content_version: 3 }, { start: 4, content_version: 2 }, { start: -1, content_version: 3 }],
  };
  const reply = await render("features/tutor/TutorPanel", { message, contentVersion: 3, hasVideo: true }, "/dashboard/lessons/1", "student", "Message");
  assert.match(reply, /dir="auto">شرح <b>المثال<\/b>/);
  assert.match(reply, /<code dir="ltr">const<\/code>/);
  assert.match(reply, /&lt;script&gt;/);
  assert.doesNotMatch(reply, /<script>|lesson-transcript/);
  assert.match(reply, /Copy answer/);
  assert.match(reply, /Copy code/);
  assert.match(reply, /Play lesson from 1:05/);
  assert.match(reply, /older lesson version/);
  assert.equal(reply.match(/Play lesson from/g)?.length, 1);
  const question = await render("features/tutor/TutorPanel", { message: { role: "user", content: "كيف؟" } }, "/dashboard/lessons/1", "student", "Message");
  assert.match(question, /aria-label="You"/);
  assert.doesNotMatch(question, /Copy answer|Video references/);
});

test("dashboard links the server-recommended lesson to its tutor only during learning", async () => {
  const file = "features/student/LearnerWorkspace";
  const journey = { step: "learning", lesson_id: 7, href: "/dashboard/lessons/7", title: "Next lesson" };
  const active = await render(file, { journey, lesson: { id: 7, title: "Flexbox" } }, "/dashboard", "student", "LearnerNextStep");
  assert.match(active, /Flexbox/);
  assert.match(active, /href="\/dashboard\/lessons\/7#lesson-tutor"/);
  const waiting = await render(file, { journey: { step: "missing_curriculum", href: "/dashboard/path", title: "Waiting" } },
    "/dashboard", "student", "LearnerNextStep");
  assert.match(waiting, /href="\/dashboard\/path"/);
  assert.doesNotMatch(waiting, /#lesson-tutor/);
});

test("pausing the selector disables pointer tilt without removing its link", async () => {
  const paths = [{ slug: "web", title: "Web", skills: [] }];
  const html = await render("pages/explore/PathSelector", { paths, paused: true });
  assert.match(html, /data-tilt="false"/);
  assert.match(html, /href="\/paths\/web"/);
});

test("provider and technology marks preserve their own artwork", async () => {
  const google = await render("features/auth/components/GoogleLoginButton", {}, "/login");
  for (const color of ["4285F4", "34A853", "FBBC05", "EA4335"]) {
    assert.ok(google.includes('fill="#' + color + '"'));
  }
  const scene = "components/ui/SceneTechnology";
  assert.match(await render(scene, { name: "React", illuminated: true }), /fill="#67defd"/i);
  assert.match(await render(scene, { name: "JavaScript" }), /fill="#f7df1e"/i);
  const mark = "components/ui/TechnologyMark";
  const iconUrl = "https://example.test/custom.svg";
  assert.ok((await render(mark, { technology: "react", iconUrl })).includes(iconUrl));
  assert.match(await render(mark, { technology: "GitHub" }), /github-original\.svg/);
});

test("toast entrance animations stop applying when SweetAlert removes its show class", async () => {
  const { default: css } = await load("styles/alerts.css?raw");
  const entrances = [...css.matchAll(/([^{}]+)\{[^{}]*animation:\s*workspaceShow/g)];
  assert.ok(entrances.length > 0);
  for (const [, selector] of entrances) assert.match(selector, /\.swal2-show\s*$/);
  assert.match(css, /\.swal2-toast:not\(\.swal2-show\)\s*\{[^}]*animation-duration: 0s !important;[^}]*transition-duration: 0s !important;/);
});

test("notices retain semantic tone and announce errors as alerts", async () => {
  for (const tone of ["info", "success", "warning", "error"]) {
    const props = { children: "Feedback", tone, error: tone === "error" };
    const html = await render("components/ui/SharedUi", props, "/", null, "Notice");
    assert.ok(html.includes('class="sp-notice ' + tone + '"'));
    assert.ok(html.includes(props.error ? 'role="alert"' : 'role="status"'));
  }
});

test("staff status labels distinguish pending work, processing and outcomes", async () => {
  const tones = { pending: "attention", processing: "info", completed: "success", failed: "danger" };
  for (const [value, tone] of Object.entries(tones)) {
    const html = await render("features/admin/components/AdminData", { value }, "/", null, "AdminStatus");
    assert.ok(html.includes('data-tone="' + tone + '"'));
    assert.ok(html.toLowerCase().includes(">" + value + "<"));
  }
});

test("dashboard metric cards reflect real data and handle unassigned lessons", async () => {
  const fixture = { lessons: { completed: 3, total: 8, required_remaining: 4 }, daily_plan: { target_minutes: 30 } };
  const summary = await render("features/student/StudentDashboard", { data: fixture }, "/dashboard", "student", "LearningMetrics");
  assert.match(summary, /38%/);
  assert.match(summary, /3 of 8 lessons completed/);
  assert.match(summary, /30 min/);
  assert.match(summary, /Required lessons/);
  const empty = await render("features/student/StudentDashboard", { data: { lessons: { completed: 0, total: 0, required_remaining: 0 } } }, "/dashboard", "student", "LearningMetrics");
  assert.match(empty, /No lessons assigned yet/);
  assert.doesNotMatch(empty, /NaN|Infinity|undefined/);
});
test("21st directions keep the real recommended lesson and distinguish mastered roadmap skills", async () => {
  const data = {
    path: { id: 4, title: "Full-stack development", skills: [] },
    journey: { step: "learning", lesson_id: 42, href: "/dashboard/lessons/42" },
    next_lesson: { id: 42, title: "React Components", skill_id: 5, duration_seconds: 600, resume_at: 83, reason: "React is below your target mastery." },
    lessons: { total: 1, completed: 0, required_remaining: 1 },
    coverage: { ready_lesson_outcomes: 5, required_leaf_count: 5 },
    gaps: [{ skill_id: 5, name: "React", mastery: .25, gap: .45, assessed: true }],
    daily_plan: { target_minutes: 30, planned_minutes: 9, lessons: [{ id: 42, title: "React Components", minutes: 9 }] },
    completion: { skills_at_target: false, required_learning_complete: false, remediation_resolved: true,
      project_idea_approved: false, policy_approved: false, policy_note: "Criteria pending approval.", remaining: [] },
  };
  const roadmap = { loading: false, data: {
    enrollments: [{ id: 3, status: "active", path: { id: 4 } }], focus_enrollment_id: 3,
    roadmap: ["HTML", "CSS", "JavaScript", "Git", "React"].map((name, index) => ({ id: index+1, name,
      state: index === 4 ? "below_target" : "mastered", lessons: index === 4 ? [{id:42}] : [] })),
  }};
  const view = (theme, body = data, road = roadmap) => render("features/student/StudentDashboard",
    { data: body, theme, roadmap: road }, "/dashboard", "student", "DashboardContent");
  const light = await view("light");
  const dark = await view("dark");
  assert.match(light, /dashboard-cockpit/);
  assert.doesNotMatch(light, /dashboard-roadmap-track/);
  assert.match(dark, /dashboard-studio/);
  assert.match(dark, /dashboard-roadmap-track/);
  assert.equal((dark.match(/Target reached/g) ?? []).length, 4);
  assert.match(dark, /React<\/strong><small>Current skill/);
  for (const html of [light, dark]) {
    assert.match(html, /\/dashboard\/lessons\/42/);
    assert.match(html, /React is below your target mastery/);
    assert.match(html, /45 points below target/);
    assert.match(html, /9 min planned with known durations/);
    assert.match(html, /Completion criteria are pending approval/);
    assert.doesNotMatch(html, /NaN|Infinity|CSS Grid foundations|Demo learner/);
  }
  const running = await view("dark", { ...data, journey: { ...data.journey, resume_href: "/dashboard/assessment?attempt=25" } });
  assert.match(running, /Resume quiz/);
  assert.doesNotMatch(running, /Ask AI Tutor|Current skill/);
  const wrongPath = await view("dark", data, { data: { ...roadmap.data, enrollments: [{ id: 3, status: "active", path: { id: 99 } }] } });
  assert.doesNotMatch(wrongPath, /dashboard-roadmap-track/);
  const placement = await view("light", { path: data.path, journey: { step: "placement", href: "/dashboard/assessment" } });
  assert.match(placement, /Getting started/);
  assert.doesNotMatch(placement, /dashboard-metrics|dashboard-roadmap-track/);
  const empty = await view("dark", { ...data, journey: { step: "missing_curriculum", title: "Awaiting lessons", href: "/dashboard/path" }, next_lesson: null,
    lessons: { total: 0, completed: 0, required_remaining: 0 }, daily_plan: { target_minutes: 30, planned_minutes: 0, lessons: [] } });
  assert.match(empty, /No lessons have been assigned yet/);
  assert.match(empty, /No lessons are pending/);
  assert.doesNotMatch(empty, /NaN|Infinity/);
});
test("Corbel KPI gauge reports assigned progress and assessment totals without a fabricated trend", async () => {
  const gauge = await render("features/student/StudentDashboard", { completed: 3, total: 8 }, "/dashboard", "student", "LearningGauge");
  assert.match(gauge, /38% of assigned lessons completed/);
  assert.match(gauge, /3 of 8 lessons/);
  const empty = await render("features/student/StudentDashboard", { completed: 0, total: 0 }, "/dashboard", "student", "LearningGauge");
  assert.match(empty, /No lessons have been assigned yet/);
  const metrics = await render("features/student/StudentDashboard", { data: {
    lessons: { completed: 3, total: 8, required_remaining: 4 }, daily_plan: { target_minutes: 30, planned_minutes: 27 },
    checkpoint: { total: 6, submitted: 2 }
  } }, "/dashboard", "student", "LearningMetrics");
  assert.match(metrics, /Quizzes submitted/);
  assert.match(metrics, /of 6 assessments/);
  assert.match(metrics, /27 min planned with known durations/);
  assert.doesNotMatch(metrics, /vs last month|growth rate/);
});

test("lesson playlist follows the active personalized sequence, skips optional reviews and preserves locks", async () => {
  const { lessonPlaylist } = await load("features/student/lessonNavigation.js");
  const item = (id, sequence, completed_at = null) => ({ id: id + 100, lesson_id: id, sequence, completed_at, lesson: { id, title: "Video " + id, duration_seconds: 300 } });
  const data = { focus_enrollment_id: 9, enrollments: [{ id: 9, status: "active", path: { title: "Full-stack" } }],
    lessons: [item(27,4),item(12,1,"2026-01-01"),item(7,2),item(88,3),item(27,4)],
    roadmap: [{ name: "React", lessons: [{ id: 88, optional_review: true }, { id: 27, access: { allowed: false, can_unlock: true } }] }] };
  const playlist = lessonPlaylist(data, "7", false);
  assert.deepEqual(playlist.items.map(x => x.id), [12,7,88,27]);
  assert.equal(playlist.previous.id, 12);
  assert.equal(playlist.next.id, 27);
  assert.equal(playlist.next.access.allowed,false);
  assert.equal(playlist.completed,1);
  assert.equal(lessonPlaylist(data,"7",true).completed,2);
  assert.equal(lessonPlaylist(data,"27",false).next,null);
  assert.equal(lessonPlaylist(data,"12",false).previous,null);
  assert.equal(lessonPlaylist(data,"999",false).next,null);
  assert.equal(lessonPlaylist({...data,enrollments:[{id:9,status:"paused"}]},"7").items.length,0);
  const pager = await render("features/student/components/LessonCoursePanel", { playlist }, "/dashboard/lessons/7", "student", "LessonPager");
  assert.match(pager,/href="\/dashboard\/lessons\/27"/);
  assert.match(pager,/Next video/);
  assert.match(pager,/href="\/dashboard\/lessons\/12"/);
  assert.doesNotMatch(pager,/href="\/dashboard\/lessons\/88"/);
  const outline = await render("features/student/components/LessonCoursePanel", { playlist, lessonId:"7",resource:{loading:false} }, "/dashboard/lessons/7", "student", "LessonCourseOutline");
  assert.match(outline,/aria-current="page"/);
  assert.match(outline,/Optional review/);
  assert.match(outline,/Trial unlock/);
  assert.match(outline,/1 \/ 4 videos completed/);
});
test("first and last video pager use safe disabled controls", async () => {
  const html = await render("features/student/components/LessonCoursePanel", { playlist:{previous:null,next:null} }, "/dashboard/lessons/7", "student", "LessonPager");
  assert.equal(html.match(/disabled=""/g)?.length,2);
  assert.doesNotMatch(html,/href="\/dashboard\/lessons\//);
});


test("home career catalog cards reflect published paths with real links and coverage", async () => {
  const paths = [
    {slug:"web",title:"Full-stack Web",career_goal:{id:1,name:"Full-stack Developer"},description:"Build web applications",skills:[{id:1,name:"React",parent_id:null,slug:"react"}],technology_keys:["react"],coverage:{curriculum_ready:true,placement_ready:true}},
    {slug:"backend",title:"Backend API",career_goal:{id:2,name:"Backend Developer"},description:"Build APIs",skills:[{id:2,name:"Node",parent_id:null,slug:"node"}],technology_keys:["node"],coverage:{curriculum_ready:false,placement_ready:false}}
  ];
  const html = await render("pages/CareerPaths", {catalog:{loaded:true,paths}});
  assert.equal(html.match(/class="home-path-card"/g)?.length,2);
  assert.match(html,/href="\/paths\/web"/);
  assert.match(html,/href="\/paths\/backend"/);
  assert.match(html,/Ready to learn/);
  assert.match(html,/Roadmap preview/);
  assert.match(html,/2 paths available/);
  assert.doesNotMatch(html,/rating|students enrolled|stars/i);
  const {filterCareerPaths}=await load("pages/careerPathFilter.js");
  assert.deepEqual(filterCareerPaths(paths,"2","").map(p=>p.slug),["backend"]);
  assert.deepEqual(filterCareerPaths(paths,"","React").map(p=>p.slug),["web"]);
  assert.deepEqual(filterCareerPaths(paths,"","Node.js").map(p=>p.slug),["backend"]);
  assert.equal(filterCareerPaths(paths,"1","Node.js").length,0);
  const empty = await render("pages/CareerPaths",{catalog:{loaded:true,paths:[]}});
  assert.match(empty,/no published paths/i);
  assert.doesNotMatch(empty,/home-path-card/);
});

