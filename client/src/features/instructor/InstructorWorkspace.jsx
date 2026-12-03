import { Link, useLocation } from "react-router";
import { Header } from "../../components/ui/SharedUi";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";
import InstructorLessons from "./Lessons";
import InstructorQuizzes from "./Quizzes";
import InstructorRecords from "./Records";

function Overview() {
  const resource = useResource("/api/instructor/overview", 15000);
  return (
    <>
      <Header title="Your teaching workspace">
        Prepare useful lessons, review assessments, and help learners move
        forward.
      </Header>
      <ResourceState resource={resource}>
        {resource.data && (
          <>
            <div className="sp-stat-grid">
              {[
                ["Lessons", resource.data.lessons],
                ["Published", resource.data.published],
                ["Processing", resource.data.processing],
              ].map(([label, value]) => (
                <article key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </article>
              ))}
            </div>
            <div className="sp-columns">
              <section className="sp-panel">
                <h2>Content needing attention</h2>
                <div className="sp-list-row">
                  <span>Processing failures</span>
                  <strong>{resource.data.failed}</strong>
                </div>
                <div className="sp-list-row">
                  <span>Assessment drafts</span>
                  <strong>{resource.data.draft_quizzes}</strong>
                </div>
                <Link to="/instructor/lessons">
                  Review lessons and processing
                </Link>
              </section>
              <section className="sp-panel">
                <h2>Your next teaching step</h2>
                <p>
                  Upload a lesson video, start processing, and review the
                  corrected transcript before publication.
                </p>
                <div className="sp-actions">
                  <Link
                    className="btn btn-primary"
                    to="/instructor/lessons?new=1"
                  >
                    Create lesson
                  </Link>
                  <Link className="btn btn-outline" to="/instructor/quizzes">
                    Review assessments
                  </Link>
                </div>
              </section>
            </div>
          </>
        )}
      </ResourceState>
    </>
  );
}
export default function InstructorWorkspace() {
  const section = useLocation().pathname.split("/")[2] ?? "";
  if (section === "lessons" || section === "resources")
    return (
      <InstructorLessons
        key={section}
        resourcesOnly={section === "resources"}
      />
    );
  if (section === "quizzes") return <InstructorQuizzes />;
  if (["paths", "students", "projects"].includes(section))
    return <InstructorRecords key={section} section={section} />;
  return <Overview />;
}
