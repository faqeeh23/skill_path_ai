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
import { learningStep } from "./learningStep";
import "./LearnerWorkspace.css";
import "./DashboardDirections.css";

const clampPercent = (value) => Math.min(100, Math.max(0, Math.round(value * 100)));

function AssignedProgress({ lessons }) {
  if (!lessons?.total) return null;
  if (lessons.total > 12) return <ProgressTrack value={lessons.completed} max={lessons.total} label="Assigned lessons completed" />;
  return (
    <div className="dashboard-segments" role="progressbar" aria-label="Assigned lessons completed"
      aria-valuemin={0} aria-valuemax={lessons.total} aria-valuenow={lessons.completed}>
      {Array.from({ length: lessons.total }, (_, index) => <span key={index} data-completed={index < lessons.completed} />)}
    </div>
  );
}

export function LearningMetrics({ data }) {
  const lessons = data.lessons;
  const plan = data.daily_plan;
  const percent = lessons?.total > 0 ? clampPercent(lessons.completed / lessons.total) : null;
  const planned = plan?.planned_minutes;
  const metrics = [
    { label: "Path progress", Icon: ChartNoAxesColumn, value: percent == null ? "—" : percent + "%",
      caption: lessons?.total > 0 ? lessons.completed + " of " + lessons.total + " lessons completed" : "No lessons assigned yet",
      detail: <AssignedProgress lessons={lessons} /> },
    { label: "Daily study target", Icon: Timer, value: plan?.target_minutes == null ? "—" : plan.target_minutes + " min",
      caption: Number.isFinite(planned) ? planned + " min planned with known durations" : "Your personal learning goal",
      detail: Number.isFinite(planned) && plan.target_minutes > 0
        ? <ProgressTrack value={Math.min(planned, plan.target_minutes)} max={plan.target_minutes} label="Known planned minutes toward daily goal" /> : null },
    { label: "Required lessons", Icon: BookOpen, value: lessons?.required_remaining ?? "—", caption: "Remaining in your current path" },
    ...(Number.isFinite(data.checkpoint?.total) ? [{ label: "Quizzes submitted", Icon: ClipboardCheck, value: data.checkpoint.submitted, caption: "of " + data.checkpoint.total + " assessments", detail: data.checkpoint.total > 0 ? <ProgressTrack value={data.checkpoint.submitted} max={data.checkpoint.total} label="Assessments submitted" /> : null }] : []),
  ];
  return <dl className="dashboard-metrics" aria-label="Learning summary">
    {metrics.map(({ label, Icon, value, caption, detail }) => <div className="dashboard-metric" key={label}>
      <dt><span className="metric-label">{label}</span><span className="metric-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span></dt>
      <dd className="metric-value">{value}</dd><dd className="metric-caption">{caption}{detail}</dd>
    </div>)}
  </dl>;
}

function LessonArtwork({ name, theme, title }) {
  const gridLesson = /css grid|grid layout/i.test(title ?? "");
  const mark = <TechnologyMark technology={name ?? title} name={name ?? title} />;
  if (theme === "dark") return <div className="dashboard-code-art" aria-hidden="true">
    <div className="dashboard-code-toolbar"><i /><i /><i /><span>{gridLesson ? "layout.css" : name ?? "Current lesson"}</span></div>
    {gridLesson
      ? <div className="dashboard-code-body"><code>.learning-grid {"{"}<br />{"  "}display: <b>grid</b>;<br />{"  "}gap: <b>1rem</b>;<br />{"}"}</code><div className="dashboard-code-grid"><i /><i /><i /><i /></div></div>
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
  const { journey, next_lesson: lesson } = data;
  const step = learningStep(journey, lesson);
  const gap = data.gaps?.find((item) => String(item.skill_id) === String(lesson?.skill_id));
  const nextLesson = step.isLesson && lesson && String(lesson.id) === String(journey.lesson_id);
  return <OverviewFeature label={step.label ?? "Up next"} title={step.title} headingId="next-step-title"
    description={step.detail} to={step.href} action={step.action}
    artwork={nextLesson ? <LessonArtwork name={gap?.name} theme={theme} title={lesson.title} /> : undefined}
    reason={nextLesson && typeof lesson.reason === "string" ? lesson.reason : undefined}>
    {step.isLesson && <Link className="ask" to={step.href + "#lesson-tutor"}>Ask AI Tutor <ChevronRight size={15} /></Link>}
  </OverviewFeature>;
}

function PlacementGuide({ path }) {
  return <section className="dashPanel placement-guide" aria-labelledby="placement-guide-heading">
    <h2 id="placement-guide-heading">Getting started</h2>
    <ol>
      <li><CheckCircle2 aria-hidden="true" /><div>Path selected<small>{path.title}</small></div></li>
      <li aria-current="step"><ClipboardCheck aria-hidden="true" /><div>Placement quiz<small>Show what you already know.</small></div></li>
      <li><PlayCircle aria-hidden="true" /><div>Lessons and skill quizzes<small>Watch your assigned videos and check your understanding.</small></div></li>
    </ol>
  </section>;
}

export function LearningGauge({ completed, total }) {
  if (!(total > 0)) return <p className="learner-muted">No lessons have been assigned yet.</p>;
  const value = clampPercent(completed / total);
  const ticks = Array.from({ length: 21 }, (_, index) => {
    const angle = Math.PI * (1 - index / 20);
    const point = (radius) => [120 + Math.cos(angle) * radius, 122 - Math.sin(angle) * radius];
    return { start: point(index % 5 === 0 ? 96 : 101), end: point(107) };
  });
  return <div className="dashboard-gauge" role="img" aria-label={value + "% of assigned lessons completed"}>
    <svg viewBox="0 0 240 139" fill="none" aria-hidden="true">
      {ticks.map(({ start, end }, index) => <line key={index} x1={start[0]} y1={start[1]} x2={end[0]} y2={end[1]}
        strokeWidth={index % 5 === 0 ? 2 : 1} className="dashboard-gauge-tick" />)}
      <path d="M32 122 A88 88 0 0 1 208 122" strokeWidth="12" strokeLinecap="round" className="dashboard-gauge-track" />
      {value > 0 && <path d="M32 122 A88 88 0 0 1 208 122" pathLength="100"
        strokeDasharray={value + " 100"} strokeWidth="12" strokeLinecap="round" className="dashboard-gauge-fill" />}
    </svg>
    <div className="dashboard-gauge-reading"><strong>{value}%</strong><span>{completed} of {total} lessons</span></div>
  </div>;
}

function PathProgress({ data }) {
  const { path, lessons, coverage } = data;
  return <Reveal className="dashPanel timePanel learner-progress corbel-gauge-card" delay={0.04} aria-labelledby="learning-progress-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-progress-heading">Path progress</h2><p>{path.career_goal?.name ?? path.title}</p></div>
      <Link to="/dashboard/progress">View progress <ChevronRight size={14} /></Link>
    </header>
    <div className="learner-panel-body dashboard-progress-body">
      <LearningGauge completed={lessons.completed} total={lessons.total} />
      <p className="dashboard-gauge-caption">Assigned lesson progress</p>
      <dl className="learner-facts dashboard-facts">
        <div><dt>Required lessons remaining</dt><dd>{lessons.required_remaining}</dd></div>
        <div><dt>Required skills with lessons</dt><dd>{coverage.ready_lesson_outcomes} / {coverage.required_leaf_count}</dd></div>
      </dl>
    </div>
    {path.skills?.length > 0 && <details className="learner-panel-disclosure dashboard-tech-disclosure">
      <summary><span className="dashboard-tech-preview">{path.skills.slice(0, 4).map((skill) => <TechnologyMark key={skill.id}
        technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />)}</span> Technologies in this path</summary>
      <TechnologyStrip technologies={path.skills} />
    </details>}
  </Reveal>;
}

function SkillGaps({ data }) {
  return <Reveal className="dashPanel skillStrip" delay={0.08} aria-labelledby="learning-skill-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-skill-heading">Skills to work on</h2><p>Focus on your remaining gaps.</p></div>
      <Link to="/dashboard/skills">All skills <ChevronRight size={14} /></Link>
    </header>
    {data.gaps?.length ? <div className="miniSkills dashboard-skills-list">
      {data.gaps.map((gap) => {
        const current = learningStep(data.journey, data.next_lesson).isLesson && String(data.next_lesson?.skill_id) === String(gap.skill_id);
        const name = gap.name ?? "Skill " + gap.skill_id;
        return <Link key={gap.skill_id} to={`/dashboard/skills?skill=${gap.skill_id}`} className={current ? "activeSkill" : "laterSkill"}>
          <span className="skillBadge"><TechnologyMark technology={name} name={name} /></span>
          <span className="dashboard-skill-detail"><strong>{name}</strong><small>{gap.assessed ? Math.round(gap.gap * 100) + " points below target" : "Not assessed"}</small>
            {gap.assessed && Number.isFinite(gap.mastery) && <ProgressTrack value={clampPercent(gap.mastery)} max={100} label={name + " assessed mastery"} />}
            {!gap.assessed && <span className="dashboard-unassessed-track" aria-hidden="true" />}
          </span>
          {current ? <span className="dashboard-next-badge">Next</span> : <ChevronRight size={16} aria-hidden="true" />}
        </Link>;
      })}
    </div> : <p className="learner-panel-body learner-muted">There are no recorded gaps in your required skills.</p>}
  </Reveal>;
}

function DailyPlan({ data }) {
  const plan = data.daily_plan;
  const next = learningStep(data.journey, data.next_lesson);
  const nextLessonId = next.isLesson ? data.next_lesson?.id : null;
  const scale = Math.max(1, plan.target_minutes ?? 0, ...plan.lessons.map((lesson) => Number.isFinite(lesson.minutes) ? lesson.minutes : 0));
  return <Reveal className="dashPanel planPreview" delay={0.06} aria-labelledby="learning-study-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-study-heading">Today's lessons</h2><p>{plan.target_minutes} min daily target · {plan.lessons.length} assigned {plan.lessons.length === 1 ? "video" : "videos"}</p></div>
      <Link to="/dashboard/settings">Edit target <ChevronRight size={14} /></Link>
    </header>
    {plan.lessons.length ? <ul className="learner-plain-list dashboard-lesson-list">
      {plan.lessons.map((lesson) => {
        const current = nextLessonId != null && String(nextLessonId) === String(lesson.id);
        return <li key={lesson.id}><Link to={`/dashboard/lessons/${lesson.id}`} className="dashboard-lesson-link">
          <span className="dashboard-play-tile"><Play size={17} fill="currentColor" /></span>
          <span><strong>{lesson.title}</strong><small>{current ? "Next lesson · " : ""}{lesson.minutes == null ? "Duration unavailable" : lesson.minutes + " min"}</small>
            {Number.isFinite(lesson.minutes) && <ProgressTrack value={lesson.minutes} max={scale} label={lesson.title + " remaining minutes"} />}
          </span>
          {current ? <span className="dashboard-next-badge">{data.next_lesson?.resume_at > 0 ? "Resume" : "Open"}</span> : <ChevronRight size={18} aria-hidden="true" />}
        </Link></li>;
      })}
    </ul> : <p className="learner-panel-body learner-muted">No lessons are pending in your current plan.</p>}
  </Reveal>;
}

function CompletionPanel({ data }) {
  const completion = data.completion;
  const checks = [
    ["skills_at_target", "Required skills at target mastery"],
    ["required_learning_complete", "Required lessons completed"],
    ["remediation_resolved", "Checkpoint practice resolved"],
    ["project_idea_approved", "Project idea approved by instructor"],
  ].filter(([key]) => typeof completion?.[key] === "boolean");
  return <Reveal className="dashPanel nextList" delay={0.12} aria-labelledby="learning-completion-heading">
    <header className="learner-panel-heading">
      <div><h2 id="learning-completion-heading">Path completion</h2><p>Learning evidence and remaining requirements</p></div>
    </header>
    <div className="learner-panel-body">
      {checks.length ? <ul className="dashboard-completion-list">
        {checks.map(([key, label]) => <li key={key}>
          {completion[key] ? <CheckCircle2 size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
          <span>{label}</span><strong>{completion[key] ? "Done" : "Pending"}</strong>
        </li>)}
      </ul> : completion?.remaining?.length > 0 ? <ul className="learner-checklist">
        {completion.remaining.map((item) => <li key={item}>{item}</li>)}
      </ul> : <p className="learner-muted">{completion?.complete ? "All requirements met." : "Review your progress and project idea."}</p>}
      {completion?.policy_approved === false && <p className="learner-muted dashboard-policy-notice">Completion criteria are pending approval.</p>}
      {completion?.policy_note && <details className="learner-policy">
        <summary>How completion works</summary><p>{completion.policy_note}</p>
      </details>}
      <div className="learner-inline-links">
        <Link to="/dashboard/assessment">Quizzes <ChevronRight size={14} /></Link>
        <Link to="/dashboard/projects">Project idea <ChevronRight size={14} /></Link>
      </div>
    </div>
  </Reveal>;
}

export function RoadmapPreview({ resource, data }) {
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
      <div><h2 id="dashboard-roadmap-heading">My learning path</h2><p>Your next step follows your placement and quiz results.</p></div>
      <Link to="/dashboard/path">View roadmap <ChevronRight size={14} /></Link>
    </header>
    {resource?.loading ? <p role="status" className="learner-muted">Loading your learning outcomes.</p> : resource?.error ? <div className="dashboard-roadmap-fallback">
      <p className="learner-muted">Roadmap preview is unavailable.</p>
      <button type="button" className="btn btn-outline" onClick={resource.refresh}>Try again</button>
    </div> : visible.length ? <ol className="dashboard-roadmap-track" aria-label="Learning outcomes in curriculum order">
      {visible.map((skill, index) => {
        const current = from + index === currentIndex;
        const mastered = skill.state === "mastered";
        const label = current ? "Current skill" : mastered ? "Target reached" : skill.state === "below_target" ? "Needs practice" : "Not assessed";
        return <li key={skill.id} data-state={current ? "current" : mastered ? "mastered" : "pending"}>
          <Link to={`/dashboard/path?skill=${skill.id}`} aria-current={current ? "step" : undefined}>
            <span className="dashboard-milestone-icon">{current ? <Play size={19} fill="currentColor" /> : mastered ? <CheckCircle2 size={19} /> : <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} />}</span>
            <strong>{skill.name}</strong><small>{label}</small>
          </Link>
        </li>;
      })}
    </ol> : <p className="learner-muted">Open the full roadmap to see your assigned skills.</p>}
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
  const data = resource.data;
  return <div className={`hub learner-workspace learning-home dashboard-${theme}`}>
    <header className="between hubTitle">
      <div><h1>Welcome back, {user.name}</h1>
        {data?.path && <Link to="/dashboard/path" className="pathLink">{data.path.title}<ChevronRight size={15} /></Link>}
      </div>
      {data?.daily_plan && <Link to="/dashboard/settings" className="streakTag"><Target size={18} />{data.daily_plan.target_minutes} min daily target</Link>}
    </header>
    <ResourceState resource={resource}><DashboardContent data={data} theme={theme} roadmap={roadmap} /></ResourceState>
  </div>;
}
