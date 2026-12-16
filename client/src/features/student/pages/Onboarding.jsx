import { Link, useLocation } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import ExplorePaths from "../../../pages/explore/ExplorePaths";
import { pathIntent } from "../../auth/pathIntent";

function SelectedPath({ intent }) {
  const resource = useResource(`/api/catalog/paths/${encodeURIComponent(intent.path)}`);
  const path = resource.data;
  if (String(path?.career_goal?.id) !== intent.goal) return null;
  return <section className="learning-next">
    <p>{path.career_goal.name}</p>
    <h2>{path.title}</h2>
    <p>Review this curriculum and confirm your choice when you are ready.</p>
    <Link className="btn btn-primary" to={`/dashboard/explore/${path.slug}`}>Review selected path</Link>
  </section>;
}

export default function Onboarding() {
  const resource = useResource("/api/student/journey");
  const journey = resource.data?.journey;
  const intent = pathIntent(useLocation().search);
  return (
    <>
      <header className="product-heading">
        <h1>Start with what you know</h1>
        <p>
          Choose your goal and a curriculum. Placement measures previously
          unassessed skills, then your evidence shapes the learning plan.
        </p>
      </header>
      <ol className="journey-steps">
        <li aria-current={journey?.step === "select_path" ? "step" : undefined}>
          Career goal and path
        </li>
        <li aria-current={journey?.step === "placement" ? "step" : undefined}>
          Placement
        </li>
        <li>Skill analysis</li>
        <li>Personalized roadmap</li>
      </ol>
      {intent && <SelectedPath key={intent.path} intent={intent} />}
      <ResourceState resource={resource}>
        {journey &&
          (journey.step === "select_path" ? (
            <ExplorePaths basePath="/dashboard/explore" />
          ) : (
            <section className="learning-next">
              <h2>{journey.title}</h2>
              <p>{journey.detail}</p>
              <Link className="btn btn-accent" to={journey.href}>
                Continue
              </Link>
              <div className="sp-actions">
                <Link to="/dashboard/skills">Review your skill analysis</Link>
                <Link to="/dashboard/path">Open your roadmap</Link>
              </div>
            </section>
          ))}
      </ResourceState>
    </>
  );
}
