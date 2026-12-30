import { useLanguage } from "../../../hooks/useLanguage.js";
import { Link, useLocation } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import ExplorePaths from "../../../pages/explore/ExplorePaths";
import { pathIntent } from "../../auth/pathIntent";
import { LearnerNextStep } from "../LearnerWorkspace";

function SelectedPath({ intent }) {
  const { t } = useLanguage();
  const resource = useResource(`/api/catalog/paths/${encodeURIComponent(intent.path)}`);
  const path = resource.data;
  if (String(path?.career_goal?.id) !== intent.goal) return null;
  return <section className="learning-next">
    <p>{path.career_goal.name}</p>
    <h2>{path.title}</h2>
    <p>{t("Review the skills in this path before you confirm your choice.", "راجع المهارات في هذا المسار قبل تأكيد اختيارك.")}</p>
    <Link className="btn btn-primary" to={`/dashboard/explore/${path.slug}`}>{t("Review selected path", "مراجعة المسار المحدد")}</Link>
  </section>;
}

export default function Onboarding() {
  const { t } = useLanguage();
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
              <h1>{t("Your next step", "خطوتك التالية")}</h1>
              <LearnerNextStep journey={journey} compact headingId="onboarding-next" />
              <Link to="/dashboard">{t("Back to overview", "العودة إلى الملخص")}</Link>
            </div>
          ))}
      </ResourceState>
    </>
  );
}
