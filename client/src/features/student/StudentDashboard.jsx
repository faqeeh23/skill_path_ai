import { Link } from "react-router";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";
import { TechnologyStrip } from "../../components/ui/TechnologyMark";
import { LearnerNextStep, LearnerPageHeader } from "./LearnerWorkspace";

export default function StudentDashboard() {
  const resource = useResource("/api/student/dashboard");
  const data = resource.data;

  return (
    <div className="learner-workspace">
      <LearnerPageHeader title="Your next learning step" description={data?.path?.title}>
        {data?.path && <Link className="btn btn-outline" to="/dashboard/path">Open roadmap</Link>}
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        {data && (
          <LearnerNextStep journey={data.journey} lesson={data.next_lesson} headingId="next-step-title" />
        )}
        {data?.path && (
          <div className="learner-dashboard-grid">
            <div className="learner-stack">
              <section className="learner-panel learner-progress" aria-labelledby="learning-progress-heading">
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
                    ? <progress aria-label="Assigned lessons completed" max={data.lessons.total} value={data.lessons.completed} />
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
              </section>

              <section className="learner-panel" aria-labelledby="learning-skill-heading">
                <header className="learner-panel-heading">
                  <h2 id="learning-skill-heading">Skills to work on</h2>
                  <Link to="/dashboard/skills">All skill evidence</Link>
                </header>
                {data.gaps?.length ? <ul className="learner-plain-list">
                  {data.gaps.map((gap) => (
                    <li key={gap.skill_id}>
                      <Link to={`/dashboard/skills?skill=${gap.skill_id}`}>{gap.name ?? `Skill ${gap.skill_id}`}</Link>
                      <span>{gap.assessed ? `${Math.round(gap.gap * 100)} points below target` : "Not assessed"}</span>
                    </li>
                  ))}
                </ul> : <p className="learner-panel-body learner-muted">There are no recorded gaps in your required skills.</p>}
              </section>
            </div>

            <div className="learner-stack">
              <section className="learner-panel" aria-labelledby="learning-study-heading">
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
              </section>

              <section className="learner-panel" aria-labelledby="learning-completion-heading">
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
              </section>
            </div>
          </div>
        )}
      </ResourceState>
    </div>
  );
}
