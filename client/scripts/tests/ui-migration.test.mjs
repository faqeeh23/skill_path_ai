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

async function render(file, props = {}, url = "/", role = null, component = "default") {
  const module = await load(file + ".jsx");
  const routePath = url.replace(/\/web$/, "/:pathId").replace(/lessons\/1$/, "lessons/:lessonId").replace("/billing/success", "/billing/:result");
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
  assert.equal(html.match(/class="sceneCanvas"/g)?.length, 1);
  assert.equal(html.match(/id="paths"/g)?.length, 1);
  assert.doesNotMatch(html, /Build your first portfolio|Filter architecture projects|project-roadmap/);
  assert.match(html, /id="tutor"[\s\S]*id="faq"/);
  assert.doesNotMatch(html, /Build a lesson planner|live-journey|Next milestone/);
  assert.match(html, /href="\/paths"/);
  assert.equal(html.match(/<h1\b/g)?.length, 1);
});

test("login keeps credential fields and account recovery", async () => {
  const html = await render("features/auth/pages/Login", {}, "/login");
  assert.match(html, /type="email"/);
  assert.match(html, /type="password"/);
  assert.match(html, /href="\/forgot-password/);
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

test("only new mastery receives the achievement animation", async () => {
  const skill = { target: 0.7, mastery_after: 0.8, measured: 0.8, gap_after: 0 };
  const result = { score: 0.8, earned: 4, total: 5, skill_changes: [
    { ...skill, skill_id: 1, previous: 0.6 }, { ...skill, skill_id: 2, previous: 0.9 },
  ] };
  const html = await render("features/student/components/AssessmentResults", { result });
  assert.equal(html.match(/gainedTile/g)?.length, 1);
  assert.match(html, /80%/);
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
