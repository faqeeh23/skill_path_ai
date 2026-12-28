import { ProgressTrack } from "../../../components/ui/WorkspacePrimitives";
import { Link } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { LearnerPageHeader } from "../LearnerWorkspace";

export default function ProgressPage() {
  const resource = useResource("/api/student/paths");
  const enrollments = resource.data?.enrollments ?? [];
  return (
    <div className="learner-workspace learner-account-page">
      <LearnerPageHeader title="Your learning history" description="Track assigned lessons and review your saved progress.">
        <Link className="btn btn-outline" to="/dashboard/skills">View skill evidence</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        <section className="learner-panel" aria-labelledby="progress-enrollments">
          <header className="learner-panel-heading"><h2 id="progress-enrollments">Your enrollments</h2></header>
          {enrollments.length > 0 ? <ul className="learner-records">
            {enrollments.map((enrollment) => (
              <li className="learner-record" key={enrollment.id}>
                <div>
                  <h3>{enrollment.path.title}</h3>
                  <span className="learner-state" data-state={enrollment.status}>
                    {enrollment.status === "active" ? "Active" : "Paused"}
                  </span>
                </div>
                <div className="learner-progress learner-enrollment-meter">
                  {enrollment.lessons_count > 0 ? <>
                    <div className="learner-meter-heading">
                      <span>Assigned lessons completed</span>
                      <strong>{enrollment.completed_lessons_count} / {enrollment.lessons_count}</strong>
                    </div>
                    <ProgressTrack label={`Assigned lessons completed for ${enrollment.path.title}`} max={enrollment.lessons_count} value={enrollment.completed_lessons_count} />
                  </> : <p className="learner-muted">No published lessons assigned yet.</p>}
                </div>
                <Link className="btn btn-outline" to={`/dashboard/path?enrollment=${enrollment.id}`}>Open roadmap</Link>
              </li>
            ))}
          </ul> : <div className="learner-panel-body">
            <p>Your learning history starts when you choose a path.</p>
            <Link className="btn btn-primary" to="/dashboard/onboarding">Choose your learning goal</Link>
          </div>}
        </section>
        {enrollments.length > 0 && <p className="learner-evidence-footnote">Lesson completion tracks assigned work. Skill evidence tracks assessed mastery.</p>}
      </ResourceState>
    </div>
  );
}
