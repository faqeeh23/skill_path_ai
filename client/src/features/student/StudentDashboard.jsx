import { motion } from "motion/react";
import useReducedMotion from "../../hooks/useReducedMotion";
import { ChevronRight, Target } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { Ring, Reveal } from "../../components/ui/WorkspacePrimitives";
import TechnologyMark, { TechnologyStrip } from "../../components/ui/TechnologyMark";
import { Link } from "react-router";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";
import { LearnerNextStep } from "./LearnerWorkspace";

const SkillLink = motion.create(Link);

export default function StudentDashboard() {
  const { user } = useAuth();
  const reduced = useReducedMotion();
  const resource = useResource("/api/student/dashboard");
  const data = resource.data;

  return (
    <div className="hub learner-workspace">
      <header className="between hubTitle">
        <div>
          <h1>Welcome back, {user.name}</h1>
          {data?.path && <Link to="/dashboard/path" className="pathLink">{data.path.title}<ChevronRight size={15} /></Link>}
        </div>
        {data?.daily_plan && <Link to="/dashboard/settings" className="streakTag">
          <Target size={18} />{data.daily_plan.target_minutes} min daily target
        </Link>}
      </header>
      <ResourceState resource={resource}>
        <div className="overviewGrid">
        {data && (
          <LearnerNextStep journey={data.journey} lesson={data.next_lesson} headingId="next-step-title" />
        )}
        {data?.path && (
          <>
              <Reveal className="dashPanel timePanel learner-progress" delay={0.06} aria-labelledby="learning-progress-heading">
                <header className="learner-panel-heading">
                  <div><h2 id="learning-progress-heading">Path progress</h2><p>{data.path.career_goal?.name}</p></div>
                  <Link to="/dashboard/progress">View progress</Link>
                </header>
                <div className="learner-panel-body">
                  <div className="learner-meter-heading">
                    <span>Assigned lessons completed</span>
                    <strong>{data.lessons.completed} / {data.lessons.total}</strong>
                  </div>
                  {data.lessons.total > 0
                    ? <Ring value={Math.round(100 * data.lessons.completed / data.lessons.total)} />
                    : <p className="learner-muted">No lessons have been assigned yet.</p>}
                  <dl className="learner-facts">
                    <div><dt>Required lessons remaining</dt><dd>{data.lessons.required_remaining}</dd></div>
                    <div><dt>Required outcomes with ready lessons</dt><dd>{data.coverage.ready_lesson_outcomes} / {data.coverage.required_leaf_count}</dd></div>
                  </dl>
                </div>
                {data.path.skills?.length > 0 && <details className="learner-panel-disclosure">
                  <summary>Technologies in this path</summary>
                  <TechnologyStrip technologies={data.path.skills} />
                </details>}
              </Reveal>

              <Reveal className="dashPanel skillStrip" delay={0.1} aria-labelledby="learning-skill-heading">
                <header className="learner-panel-heading">
                  <h2 id="learning-skill-heading">Skills to work on</h2>
                  <Link to="/dashboard/skills">All skill evidence</Link>
                </header>
                {data.gaps?.length ? <div className="miniSkills">
                  {data.gaps.map((gap, index) => (
                    <SkillLink key={gap.skill_id} to={`/dashboard/skills?skill=${gap.skill_id}`}
                      className={data.next_lesson?.skill_id === gap.skill_id ? "activeSkill" : "laterSkill"}
                      initial={reduced ? false : { opacity: 0, scale: 0.87 }} animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: reduced ? 0 : 0.14 + index * 0.05 }}>
                      <span className="skillBadge"><TechnologyMark technology={gap.name} name={gap.name} /></span>
                      <span>{gap.name ?? "Skill " + gap.skill_id}</span>
                      <small>{gap.assessed ? Math.round(gap.gap * 100) + " points below target" : "Not assessed"}</small>
                    </SkillLink>
                  ))}
                </div> : <p className="learner-panel-body learner-muted">There are no recorded gaps in your required skills.</p>}
              </Reveal>

              <Reveal className="dashPanel planPreview" delay={0.16} aria-labelledby="learning-study-heading">
                <header className="learner-panel-heading">
                  <h2 id="learning-study-heading">Study plan</h2>
                  <Link to="/dashboard/settings">Edit target</Link>
                </header>
                <div className="learner-panel-body">
                  <p><strong>{data.daily_plan.target_minutes} min</strong> daily target</p>
                  {!data.daily_plan.lessons.length && <p className="learner-muted">Upcoming lessons with known durations will appear here.</p>}
                </div>
                {data.daily_plan.lessons.length > 0 && <ul className="learner-plain-list">
                  {data.daily_plan.lessons.map((lesson) => (
                    <li key={lesson.id}>
                      <Link to={`/dashboard/lessons/${lesson.id}`}>{lesson.title}</Link><span>{lesson.minutes} min</span>
                    </li>
                  ))}
                </ul>}
              </Reveal>

              <Reveal className="dashPanel nextList" delay={0.19} aria-labelledby="learning-completion-heading">
                <header className="learner-panel-heading"><h2 id="learning-completion-heading">Path completion</h2></header>
                <div className="learner-panel-body">
                  {data.completion?.remaining.length > 0 ? <ul className="learner-checklist">
                    {data.completion.remaining.map((item) => <li key={item}>{item}</li>)}
                  </ul> : <p className="learner-muted">{data.completion?.complete ? "All requirements met." : "Review your progress and project idea."}</p>}
                  {data.completion?.policy_note && <details className="learner-policy">
                    <summary>How completion works</summary><p>{data.completion.policy_note}</p>
                  </details>}
                  <div className="learner-inline-links">
                    <Link to="/dashboard/assessment">Assessments</Link>
                    <Link to="/dashboard/projects">Project idea</Link>
                  </div>
                </div>
              </Reveal>
          </>
        )}
        </div>
      </ResourceState>
    </div>
  );
}
