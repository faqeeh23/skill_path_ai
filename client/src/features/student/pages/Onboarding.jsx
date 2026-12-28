import { Link, useLocation } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import ExplorePaths from "../../../pages/explore/ExplorePaths";
import { pathIntent } from "../../auth/pathIntent";
import { LearnerNextStep } from "../LearnerWorkspace";

function SelectedPath({ intent }) {
  const resource = useResource(`/api/catalog/paths/${encodeURIComponent(intent.path)}`);
  const path = resource.data;
  if (String(path?.career_goal?.id) !== intent.goal) return null;
  return <section className="learning-next">
    <p>{path.career_goal.name}</p>
    <h2>{path.title}</h2>
    <p>Review the skills in this path before you confirm your choice.</p>
    <Link className="btn btn-primary" to={`/dashboard/explore/${path.slug}`}>Review selected path</Link>
  </section>;
}

export default function Onboarding() {
  const resource = useResource("/api/student/journey");
  const journey = resource.data?.journey;
  const intent = pathIntent(useLocation().search);
  return (
    <>
      {intent && journey?.step === "select_path" && <SelectedPath key={intent.path} intent={intent} />}
      <ResourceState resource={resource}>
        {journey &&
          (journey.step === "select_path" ? (
            <ExplorePaths basePath="/dashboard/explore" />
          ) : (
            <div className="learner-workspace">
              <h1>Your next step</h1>
              <LearnerNextStep journey={journey} compact headingId="onboarding-next" />
              <Link to="/dashboard">Back to overview</Link>
            </div>
          ))}
      </ResourceState>
    </>
  );
}
