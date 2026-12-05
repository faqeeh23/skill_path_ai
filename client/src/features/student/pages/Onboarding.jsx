import { Link } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import ExplorePaths from "../../../pages/explore/ExplorePaths";

export default function Onboarding() {
  const resource = useResource("/api/student/journey");
  const journey = resource.data?.journey;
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
