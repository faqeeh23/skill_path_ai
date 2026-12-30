import { useLanguage } from "../../hooks/useLanguage.js";
import {
  BookOpen, ChartNoAxesColumn, CheckCircle2, ChevronRight, Circle, ClipboardCheck,
  Code2, Play, PlayCircle, Target, Timer,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import { Reveal, ProgressTrack } from "../../components/ui/WorkspacePrimitives";
import OverviewFeature from "../../components/ui/OverviewFeature";
import TechnologyMark, { TechnologyStrip } from "../../components/ui/TechnologyMark";
import { Link } from "react-router";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";
import { learningStep, lessonReason } from "./learningStep";
import "./LearnerWorkspace.css";
import "./DashboardDirections.css";

const clampPercent = (value) => Math.min(100, Math.max(0, Math.round(value * 100)));

function AssignedProgress({ lessons }) {
  const { t } = useLanguage();
  if (!lessons?.total) return null;
  if (lessons.total > 12) return <ProgressTrack value={lessons.completed} max={lessons.total} label={t("Assigned lessons completed", "الدروس المكلّف بها التي أكملتها")} />;
  return (
    <div className="dashboard-segments" role="progressbar" aria-label={t("Assigned lessons completed", "الدروس المكلّف بها التي أكملتها")}
      aria-valuemin={0} aria-valuemax={lessons.total} aria-valuenow={lessons.completed}>
      {Array.from({ length: lessons.total }, (_, index) => <span key={index} data-completed={index < lessons.completed} />)}
    </div>
  );
}

export function LearningMetrics({ data }) {
  const { t } = useLanguage();
  const lessons = data.lessons;
  const plan = data.daily_plan;
  const percent = lessons?.total > 0 ? clampPercent(lessons.completed / lessons.total) : null;
  const planned = plan?.planned_minutes;
  const metrics = [
    { label: t("Path progress", "التقدم في المسار"), Icon: ChartNoAxesColumn, value: percent == null ? "—" : percent + "%",
      caption: lessons?.total > 0 ? lessons.completed + t(" of ", " من ") + lessons.total + " " + t("lessons completed", "دروس مكتملة") : t("No lessons assigned yet", "لم تُحدّد لك دروس بعد"),
      detail: <AssignedProgress lessons={lessons} /> },
    { label: t("Daily study target", "هدف الدراسة اليومي"), Icon: Timer, value: plan?.target_minutes == null ? "—" : plan.target_minutes + t(" min", " دقيقة"),
      caption: Number.isFinite(planned) ? planned + " " + t("min planned with known durations", "دقيقة مخططة للدروس المعروفة مدتها") : t("Your personal learning goal", "هدفك التعليمي الشخصي"),
      detail: Number.isFinite(planned) && plan.target_minutes > 0
        ? <ProgressTrack value={Math.min(planned, plan.target_minutes)} max={plan.target_minutes} label={t("Known planned minutes toward daily goal", "الدقائق المخططة من هدف اليوم")} /> : null },
    { label: t("Required lessons", "الدروس المطلوبة"), Icon: BookOpen, value: lessons?.required_remaining ?? "—", caption: t("Remaining in your current path", "المتبقية في مسارك الحالي") },
    ...(Number.isFinite(data.checkpoint?.total) ? [{ label: t("Quizzes submitted", "الاختبارات المُسلّمة"), Icon: ClipboardCheck, value: data.checkpoint.submitted, caption: t(`of ${data.checkpoint.total} assessments`, `من أصل ${data.checkpoint.total} اختبارًا`), detail: data.checkpoint.total > 0 ? <ProgressTrack value={data.checkpoint.submitted} max={data.checkpoint.total} label={t("Assessments submitted", "الاختبارات المُسلّمة")} /> : null }] : []),
  ];
  return <dl className="dashboard-metrics" aria-label={t("Learning summary", "ملخص التعلّم")}>
    {metrics.map(({ label, Icon, value, caption, detail }) => <div className="dashboard-metric" key={label}>
      <dt><span className="metric-label">{label}</span><span className="metric-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span></dt>
      <dd className="metric-value">{value}</dd><dd className="metric-caption">{caption}{detail}</dd>
    </div>)}
  </dl>;
}

function LessonArtwork({ name, theme, title }) {
  const { t } = useLanguage();
  const gridLesson = /css grid|grid layout/i.test(title ?? "");
  const mark = <TechnologyMark technology={name ?? title} name={name ?? title} />;
  if (theme === "dark") return <div className="dashboard-code-art" aria-hidden="true">
    <div className="dashboard-code-toolbar"><i /><i /><i /><span>{gridLesson ? "layout.css" : name ?? t("Current lesson", "الدرس الحالي")}</span></div>
    {gridLesson
      ? <div className="dashboard-code-body"><code dir="ltr">.learning-grid {"{"}<br />{"  "}display: <b>grid</b>;<br />{"  "}gap: <b>1rem</b>;<br />{"}"}</code><div className="dashboard-code-grid"><i /><i /><i /><i /></div></div>
      : <div className="dashboard-code-symbol">{mark}<Code2 size={28} strokeWidth={1.5} /><span>{name ?? title}</span></div>}
  </div>;
  return <div className="dashboard-orbit-art" aria-hidden="true">
    <span className="dashboard-orbit orbit-outer" /><span className="dashboard-orbit orbit-inner" />
    <div className="dashboard-orbit-mark">{mark}</div>
    <span className="orbit-node orbit-node-start"><CheckCircle2 size={18} /></span>
    <span className="orbit-node orbit-node-current"><Play size={19} fill="currentColor" /></span>
    <span className="orbit-node orbit-node-next"><Circle size={15} /></span>
  </div>;
}

export function DashboardNextStep({ data, theme }) {
  const { t } = useLanguage();
  const { journey, next_lesson: lesson } = data;
  const step = learningStep(journey, lesson, t);
  const gap = data.gaps?.find((item) => String(item.skill_id) === String(lesson?.skill_id));
  const nextLesson = step.isLesson && lesson && String(lesson.id) === String(journey.lesson_id);
  return <OverviewFeature label={step.label ?? t("Up next", "الخطوة التالية")} title={step.title} headingId="next-step-title"
    description={step.detail} to={step.href} action={step.action}
    artwork={nextLesson ? <LessonArtwork name={gap?.name} theme={theme} title={lesson.title} /> : undefined}
    reason={nextLesson && typeof lesson.reason === "string" ? lessonReason(lesson.reason, t) : undefined}>
    {step.isLesson && <Link className="ask" to={step.href + "#lesson-tutor"}>{t("Ask AI Tutor", "اسأل المعلّم الذكي")} <ChevronRight size={15} /></Link>}
  </OverviewFeature>;
}

function PlacementGuide({ path }) {
  const { t } = useLanguage();
  return <section className="dashPanel placement-guide" aria-labelledby="placement-guide-heading">
    <h2 id="placement-guide-heading">{t("Getting started", "البداية")}</h2>
    <ol>
      <li><CheckCircle2 aria-hidden="true" /><div>{t("Path selected", "اخترت مسارك")}<small>{path.title}</small></div></li>
      <li aria-current="step"><ClipboardCheck aria-hidden="true" /><div>{t("Placement quiz", "اختبار تحديد المستوى")}<small>{t("Show what you already know.", "أظهر ما تعرفه مسبقًا.")}</small></div></li>
      <li><PlayCircle aria-hidden="true" /><div>{t("Lessons and skill quizzes", "الدروس واختبارات المهارات")}<small>{t("Watch your assigned videos and check your understanding.", "شاهد الدروس المخصصة لك واختبر فهمك.")}</small></div></li>
    </ol>
  </section>;
}

export function LearningGauge({ completed, total }) {
  const { t } = useLanguage();
  if (!(total > 0)) return <p className="learner-muted">{t("No lessons have been assigned yet.", "لم تُحدّد لك دروس بعد.")}</p>;
  const value = clampPercent(completed / total);
  const ticks = Array.from({ length: 21 }, (_, index) => {
    const angle = Math.PI * (1 - index / 20);
    const point = (radius) => [120 + Math.cos(angle) * radius, 122 - Math.sin(angle) * radius];
    return { start: point(index % 5 === 0 ? 96 : 101), end: point(107) };
  });
  return <div className="dashboard-gauge" role="img" aria-label={value + t("% of assigned lessons completed", "% من الدروس المخصصة لك مكتملة")}>
    <svg viewBox="0 0 240 139" fill="none" aria-hidden="true">
      {ticks.map(({ start, end }, index) => <line key={index} x1={start[0]} y1={start[1]} x2={end[0]} y2={end[1]}
        strokeWidth={index % 5 === 0 ? 2 : 1} className="dashboard-gauge-tick" />)}
      <path d="M32 122 A88 88 0 0 1 208 122" strokeWidth="12" strokeLinecap="round" className="dashboard-gauge-track" />
      {value > 0 && <path d="M32 122 A88 88 0 0 1 208 122" pathLength="100"
        strokeDasharray={value + " 100"} strokeWidth="12" strokeLinecap="round" className="dashboard-gauge-fill" />}
    </svg>
    <div className="dashboard-gauge-reading"><strong>{value}%</strong><span>{completed} {t("of", "من")} {total} {t("lessons", "دروس")}</span></div>
  </div>;
}

function PathProgress({ data }) {
  const { t } = useLanguage();
  const { path, lessons, coverage } = data;
  return <Reveal className="dashPanel timePanel learner-progress corbel-gauge-card" delay={0.04} aria-labelledby="learning-progress-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-progress-heading">{t("Path progress", "التقدم في المسار")}</h2><p>{path.career_goal?.name ?? path.title}</p></div>
      <Link to="/dashboard/progress">{t("View progress", "عرض التقدم")} <ChevronRight size={14} /></Link>
    </header>
    <div className="learner-panel-body dashboard-progress-body">
      <LearningGauge completed={lessons.completed} total={lessons.total} />
      <p className="dashboard-gauge-caption">{t("Assigned lesson progress", "نسبة إكمال الدروس المخصصة لك")}</p>
      <dl className="learner-facts dashboard-facts">
        <div><dt>{t("Required lessons remaining", "الدروس المطلوبة المتبقية")}</dt><dd>{lessons.required_remaining}</dd></div>
        <div><dt>{t("Required skills with lessons", "المهارات المطلوبة التي لها دروس")}</dt><dd>{coverage.ready_lesson_outcomes} / {coverage.required_leaf_count}</dd></div>
      </dl>
    </div>
    {path.skills?.length > 0 && <details className="learner-panel-disclosure dashboard-tech-disclosure">
      <summary><span className="dashboard-tech-preview">{path.skills.slice(0, 4).map((skill) => <TechnologyMark key={skill.id}
        technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />)}</span> {t("Technologies in this path", "التقنيات في هذا المسار")}</summary>
      <TechnologyStrip technologies={path.skills} />
    </details>}
  </Reveal>;
}

function SkillGaps({ data }) {
  const { t } = useLanguage();
  return <Reveal className="dashPanel skillStrip" delay={0.08} aria-labelledby="learning-skill-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-skill-heading">{t("Skills to work on", "مهارات تحتاج إلى تدريب")}</h2><p>{t("Focus on your remaining gaps.", "ركّز على المهارات التي لم تتقنها بعد.")}</p></div>
      <Link to="/dashboard/skills">{t("All skills", "جميع المهارات")} <ChevronRight size={14} /></Link>
    </header>
    {data.gaps?.length ? <div className="miniSkills dashboard-skills-list">
      {data.gaps.map((gap) => {
        const current = learningStep(data.journey, data.next_lesson).isLesson && String(data.next_lesson?.skill_id) === String(gap.skill_id);
        const name = gap.name ?? t("Skill", "مهارة") + " " + gap.skill_id;
        return <Link key={gap.skill_id} to={`/dashboard/skills?skill=${gap.skill_id}`} className={current ? "activeSkill" : "laterSkill"}>
          <span className="skillBadge"><TechnologyMark technology={name} name={name} /></span>
          <span className="dashboard-skill-detail"><strong>{name}</strong><small>{gap.assessed ? Math.round(gap.gap * 100) + " " + t("points below target", "نقطة للوصول إلى الهدف") : t("Not assessed", "لم تُقيّم بعد")}</small>
            {gap.assessed && Number.isFinite(gap.mastery) && <ProgressTrack value={clampPercent(gap.mastery)} max={100} label={name + " " + t("assessed mastery", "مستوى الإتقان")} />}
            {!gap.assessed && <span className="dashboard-unassessed-track" aria-hidden="true" />}
          </span>
          {current ? <span className="dashboard-next-badge">{t("Next", "التالي")}</span> : <ChevronRight size={16} aria-hidden="true" />}
        </Link>;
      })}
    </div> : <p className="learner-panel-body learner-muted">{t("There are no recorded gaps in your required skills.", "لا توجد فجوات مسجّلة في مهاراتك المطلوبة.")}</p>}
  </Reveal>;
}

function DailyPlan({ data }) {
  const { t } = useLanguage();
  const plan = data.daily_plan;
  const next = learningStep(data.journey, data.next_lesson);
  const nextLessonId = next.isLesson ? data.next_lesson?.id : null;
  const scale = Math.max(1, plan.target_minutes ?? 0, ...plan.lessons.map((lesson) => Number.isFinite(lesson.minutes) ? lesson.minutes : 0));
  return <Reveal className="dashPanel planPreview" delay={0.06} aria-labelledby="learning-study-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-study-heading">{t("Today's lessons", "دروس اليوم")}</h2><p>{plan.target_minutes} {t("min daily target ·", "دقيقة يوميًا ·")} {plan.lessons.length} {t(plan.lessons.length === 1 ? "assigned video" : "assigned videos", "مقطع فيديو ضمن خطتك")}</p></div>
      <Link to="/dashboard/settings">{t("Edit target", "تعديل الهدف")} <ChevronRight size={14} /></Link>
    </header>
    {plan.lessons.length ? <ul className="learner-plain-list dashboard-lesson-list">
      {plan.lessons.map((lesson) => {
        const current = nextLessonId != null && String(nextLessonId) === String(lesson.id);
        return <li key={lesson.id}><Link to={`/dashboard/lessons/${lesson.id}`} className="dashboard-lesson-link">
          <span className="dashboard-play-tile"><Play size={17} fill="currentColor" /></span>
          <span><strong>{lesson.title}</strong><small>{current ? t("Next lesson ·", "الدرس التالي ·") + " " : ""}{lesson.minutes == null ? t("Duration unavailable", "المدة غير متاحة") : lesson.minutes + t(" min", " دقيقة")}</small>
            {Number.isFinite(lesson.minutes) && <ProgressTrack value={lesson.minutes} max={scale} label={lesson.title + " " + t("remaining minutes", "الدقائق المتبقية")} />}
          </span>
          {current ? <span className="dashboard-next-badge">{data.next_lesson?.resume_at > 0 ? t("Resume", "متابعة") : t("Open", "فتح")}</span> : <ChevronRight size={18} aria-hidden="true" />}
        </Link></li>;
      })}
    </ul> : <p className="learner-panel-body learner-muted">{t("No lessons are pending in your current plan.", "لا توجد دروس متبقية في خطتك الحالية.")}</p>}
  </Reveal>;
}

function CompletionPanel({ data }) {
  const { t } = useLanguage();
  const completion = data.completion;
  const checks = [
    ["skills_at_target", t("Required skills at target mastery", "بلوغ مستوى الإتقان المطلوب للمهارات")],
    ["required_learning_complete", t("Required lessons completed", "إكمال الدروس المطلوبة")],
    ["remediation_resolved", t("Checkpoint practice resolved", "إنهاء التدريب الإضافي")],
    ["project_idea_approved", t("Project idea approved by instructor", "موافقة المدرّس على فكرة المشروع")],
  ].filter(([key]) => typeof completion?.[key] === "boolean");
  return <Reveal className="dashPanel nextList" delay={0.12} aria-labelledby="learning-completion-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-completion-heading">{t("Path completion", "إكمال المسار")}</h2><p>{t("Learning evidence and remaining requirements", "تقدّمك والمتطلبات المتبقية")}</p></div>
    </header>
    <div className="learner-panel-body">
      {checks.length ? <ul className="dashboard-completion-list">
        {checks.map(([key, label]) => <li key={key}>
          {completion[key] ? <CheckCircle2 size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
          <span>{label}</span><strong>{completion[key] ? t("Done", "مكتمل") : t("Pending", "قيد الانتظار")}</strong>
        </li>)}
      </ul> : completion?.remaining?.length > 0 ? <ul className="learner-checklist">
        {completion.remaining.map((item) => <li key={item}>{item}</li>)}
      </ul> : <p className="learner-muted">{completion?.complete ? t("All requirements met.", "استوفيت جميع المتطلبات.") : t("Review your progress and project idea.", "راجع تقدمك وفكرة مشروعك.")}</p>}
      {completion?.policy_approved === false && <p className="learner-muted dashboard-policy-notice">{t("Completion criteria are pending approval.", "معايير الإكمال بانتظار الاعتماد.")}</p>}
      {completion?.policy_note && <details className="learner-policy">
        <summary>{t("How completion works", "كيف يُحتسب الإكمال؟")}</summary><p>{completion.policy_approved === false ? t(completion.policy_note, "لم تُعتمد معايير إكمال البرنامج بعد. تبيّن هذه المؤشرات تقدّمك في التعلّم ولا تمنحك شهادة إتمام.") : completion.policy_note}</p>
      </details>}
      <div className="learner-inline-links">
        <Link to="/dashboard/assessment">{t("Quizzes", "الاختبارات")} <ChevronRight size={14} /></Link>
        <Link to="/dashboard/projects">{t("Project idea", "فكرة المشروع")} <ChevronRight size={14} /></Link>
      </div>
    </div>
  </Reveal>;
}

export function RoadmapPreview({ resource, data }) {
  const { t } = useLanguage();
  const response = resource?.data;
  const focus = response?.enrollments?.find((item) => String(item.id) === String(response.focus_enrollment_id));
  const matches = focus?.status === "active" && String(focus.path?.id) === String(data.path?.id);
  const outcomes = matches ? response.roadmap ?? [] : [];
  const step = learningStep(data.journey, data.next_lesson);
  const currentIndex = step.isLesson ? outcomes.findIndex((skill) => skill.lessons?.some((lesson) => String(lesson.id) === String(data.journey.lesson_id))
    || String(skill.id) === String(data.next_lesson?.skill_id)) : -1;
  const from = currentIndex < 0 ? 0 : Math.max(0, Math.min(Math.max(0, outcomes.length - 5), currentIndex - 2));
  const visible = outcomes.slice(from, from + 5);
  return <section className="dashPanel dashboard-roadmap" aria-labelledby="dashboard-roadmap-heading">
    <header className="learner-panel-heading">
      <div><h2 id="dashboard-roadmap-heading">{t("My learning path", "مساري التعليمي")}</h2><p>{t("Your next step follows your placement and quiz results.", "تُحدّد خطوتك التالية وفقًا لنتائج تحديد المستوى والاختبارات.")}</p></div>
      <Link to="/dashboard/path">{t("View roadmap", "عرض خريطة المسار")} <ChevronRight size={14} /></Link>
    </header>
    {resource?.loading ? <p role="status" className="learner-muted">{t("Loading your learning outcomes.", "جارٍ تحميل مخرجات التعلّم.")}</p> : resource?.error ? <div className="dashboard-roadmap-fallback">
      <p className="learner-muted">{t("Roadmap preview is unavailable.", "تعذّرت معاينة خريطة المسار.")}</p>
      <button type="button" className="btn btn-outline" onClick={resource.refresh}>{t("Try again", "إعادة المحاولة")}</button>
    </div> : visible.length ? <ol className="dashboard-roadmap-track" aria-label={t("Learning outcomes in curriculum order", "مخرجات التعلّم بترتيب المنهج")}>
      {visible.map((skill, index) => {
        const current = from + index === currentIndex;
        const mastered = skill.state === "mastered";
        const label = current ? t("Current skill", "المهارة الحالية") : mastered ? t("Target reached", "تحقق الهدف") : skill.state === "below_target" ? t("Needs practice", "تحتاج إلى تدريب") : t("Not assessed", "لم تُقيّم بعد");
        return <li key={skill.id} data-state={current ? "current" : mastered ? "mastered" : "pending"}>
          <Link to={`/dashboard/path?skill=${skill.id}`} aria-current={current ? "step" : undefined}>
            <span className="dashboard-milestone-icon">{current ? <Play size={19} fill="currentColor" /> : mastered ? <CheckCircle2 size={19} /> : <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} />}</span>
            <strong>{skill.name}</strong><small>{label}</small>
          </Link>
        </li>;
      })}
    </ol> : <p className="learner-muted">{t("Open the full roadmap to see your assigned skills.", "افتح خريطة المسار الكاملة لرؤية المهارات المخصصة لك.")}</p>}
  </section>;
}

export function DashboardContent({ data, theme = "light", roadmap }) {
  if (!data?.journey) return null;
  const needsPlacement = ["placement", "missing_placement"].includes(data.journey.step);
  if (!data.path || needsPlacement) return <div className="dashboard-direction-grid dashboard-start-grid">
    <DashboardNextStep data={data} theme={theme} />
    {data.path && needsPlacement && <PlacementGuide path={data.path} />}
  </div>;
  const dark = theme === "dark";
  return <div className={"dashboard-direction dashboard-corbel " + (dark ? "dashboard-studio" : "dashboard-cockpit")}>
    <LearningMetrics data={data} />
    <div className="dashboard-corbel-primary">
      <div className="dashboard-column dashboard-study-column">
        <DashboardNextStep data={data} theme={theme} />
        <DailyPlan data={data} />
      </div>
      <PathProgress data={data} />
    </div>
    {dark && <RoadmapPreview resource={roadmap} data={data} />}
    <div className="dashboard-direction-grid dashboard-lower-grid">
      <SkillGaps data={data} /><CompletionPanel data={data} />
    </div>
  </div>;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const theme = useTheme()?.theme ?? "light";
  const resource = useResource("/api/student/dashboard");
  const data = resource.data;
  const needsPlacement = ["placement", "missing_placement"].includes(data?.journey?.step);
  const roadmap = useResource(theme === "dark" && data?.path && !needsPlacement ? "/api/student/paths" : null);
  return <DashboardScreen user={user} theme={theme} resource={resource} roadmap={roadmap} />;
}

export function DashboardScreen({ user, theme, resource, roadmap }) {
  const { t } = useLanguage();
  const data = resource.data;
  return <div className={`hub learner-workspace learning-home dashboard-${theme}`}>
    <header className="between hubTitle">
      <div><h1>{t("Welcome back,", "مرحبًا بعودتك،")} <bdi>{user.name}</bdi></h1>
        {data?.path && <Link to="/dashboard/path" className="pathLink">{data.path.title}<ChevronRight size={15} /></Link>}
      </div>
      {data?.daily_plan && <Link to="/dashboard/settings" className="streakTag"><Target size={18} />{data.daily_plan.target_minutes} {t("min daily target", "دقيقة يوميًا")}</Link>}
    </header>
    <ResourceState resource={resource}><DashboardContent data={data} theme={theme} roadmap={roadmap} /></ResourceState>
  </div>;
}
