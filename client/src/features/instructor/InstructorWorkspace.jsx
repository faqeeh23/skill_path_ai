import { WorkspaceSummary, LessonDistribution } from "../../components/ui/OverviewFeature";
import { lazy, Suspense } from "react";
import { Link, useLocation } from "react-router";
import { Header, Icon } from "../../components/ui/SharedUi";
import LoadingScreen from "../../components/ui/LoadingScreen";
import { faAngleRight, faPlus } from "@fortawesome/free-solid-svg-icons";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";

const InstructorLessons = lazy(() => import("./Lessons"));
const InstructorQuizzes = lazy(() => import("./Quizzes"));
const InstructorRecords = lazy(() => import("./Records"));

const tasks = [
  { key: "failed", label: "Video processing failed", action: "Review failures", to: "/instructor/resources?filter=failed" },
  { key: "ready_to_publish", label: "Lessons ready for admin review", action: "Review transcripts", to: "/instructor/lessons?filter=ready" },
  { key: "pending_reviews", label: "Project ideas awaiting review", action: "Review ideas", to: "/instructor/projects?filter=proposed" },
  { key: "draft_quizzes", label: "Assessment drafts", action: "Review assessments", to: "/instructor/quizzes?filter=draft" },
];

function Overview() {
  const resource = useResource("/api/instructor/overview", 15000);
  const data = resource.data;
  const pending = data ? tasks.filter(({ key }) => data[key] > 0) : [];
  return (
    <>
      <Header title="Teaching overview" action={
        <Link className="btn btn-ghost instructor-icon-action" to="/instructor/lessons?new=1">
          <Icon icon={faPlus} /> New lesson
        </Link>
      }>
        See what needs your attention and pick up where you left off.
      </Header>
      <ResourceState resource={resource}>
        {data && (
          <>
            <div className="instructor-metrics" aria-label="Lesson counts">
              <Link to="/instructor/lessons"><span>All lessons</span><strong>{data.lessons}</strong></Link>
              <Link to="/instructor/lessons?filter=published"><span>Published</span><strong>{data.published}</strong></Link>
              <Link to="/instructor/resources?filter=processing"><span>Processing videos</span><strong>{data.processing}</strong></Link>
            </div>
            <WorkspaceSummary label="Course studio"
              title={pending.length ? pending[0].label : "Your lesson library"}
              description={pending.length ? data[pending[0].key] + " awaiting your attention." : "Create a lesson or review your published material."}
              to={pending[0]?.to ?? "/instructor/lessons?new=1"} action={pending[0]?.action ?? "New lesson"}>
              <LessonDistribution total={data.lessons} rows={[
                ["Published", data.published, "/instructor/lessons?filter=published"],
                ["Unpublished", data.lessons - data.published],
              ]} />
            </WorkspaceSummary>
            <div className="instructor-overview">
              <section className="instructor-list" aria-labelledby="instructor-tasks">
                <div className="instructor-list-heading">
                  <h2 id="instructor-tasks">Needs attention</h2>
                  {pending.length > 0 && <span>{pending.reduce((count, task) => count + data[task.key], 0)} items</span>}
                </div>
                {pending.map(({ key, label, action, to }) => (
                  <Link className="instructor-row instructor-task" to={to} key={key}>
                    <strong className="instructor-task-count" data-task={key}>{data[key]}</strong>
                    <div><strong>{label}</strong><span>{action}</span></div>
                    <Icon icon={faAngleRight} />
                  </Link>
                ))}
                {pending.length === 0 && (
                  <div className="instructor-empty">
                    <h3>{data.lessons ? "You’re caught up" : "Start with a lesson"}</h3>
                    <p>{data.lessons ? "New items will appear here when they need your review." : "Save a lesson draft with a video to start preparing its transcript."}</p>
                  </div>
                )}
              </section>
              <section className="instructor-list" aria-labelledby="instructor-shortcuts">
                <div className="instructor-list-heading"><h2 id="instructor-shortcuts">Quick links</h2></div>
                <Link className="instructor-row instructor-shortcut" to="/instructor/quizzes?generate=1">Generate an assessment <Icon icon={faAngleRight} /></Link>
                <Link className="instructor-row instructor-shortcut" to="/instructor/students">View learner progress <Icon icon={faAngleRight} /></Link>
                <Link className="instructor-row instructor-shortcut" to="/instructor/paths">Browse learning paths <Icon icon={faAngleRight} /></Link>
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
  if (!section) return <Overview />;
  return (
    <Suspense fallback={<LoadingScreen />}>
      {section === "lessons" || section === "resources" ? (
        <InstructorLessons key={section} resourcesOnly={section === "resources"} />
      ) : section === "quizzes" ? (
        <InstructorQuizzes />
      ) : (
        <InstructorRecords key={section} section={section} />
      )}
    </Suspense>
  );
}
