import { Header } from "../../../components/ui/SharedUi";
import { Link } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState, StatusPill } from "../../learning/components/FeatureUi";
export default function ProgressPage() {
  const resource = useResource("/api/student/paths");
  const rows = resource.data?.enrollments ?? [];
  return (
    <>
      <Header title="Your learning progress">
        Track lesson completion across your learning paths. Skill mastery is
        based on assessment evidence.
      </Header>
      <ResourceState resource={resource} empty={resource.data && !rows.length}>
        <div className="learning-card-grid">
          {rows.map((e) => (
            <section className="sp-panel" key={e.id}>
              <StatusPill value={e.status} />
              <h2>{e.path.title}</h2>
              <strong className="learning-big-number">
                {e.lessons_count
                  ? Math.round(
                      (e.completed_lessons_count / e.lessons_count) * 100,
                    )
                  : 0}
                %
              </strong>
              <progress
                value={e.completed_lessons_count}
                max={e.lessons_count || 1}
                aria-label={`${e.path.title} completion`}
              />
              <p>
                {e.completed_lessons_count} of {e.lessons_count} lessons
                completed
              </p>
              <Link to="/dashboard/path">Review learning plan</Link>
            </section>
          ))}
        </div>
        <section className="sp-panel">
          <h2>Your next step</h2>
          <p>
            Use a checkpoint to update your skill evidence, or continue an
            assigned lesson.
          </p>
          <div className="sp-actions">
            <Link className="btn btn-primary" to="/dashboard/assessment">
              Take an assessment
            </Link>
            <Link className="btn btn-outline" to="/dashboard/skills">
              View skill evidence
            </Link>
          </div>
        </section>
      </ResourceState>
    </>
  );
}
