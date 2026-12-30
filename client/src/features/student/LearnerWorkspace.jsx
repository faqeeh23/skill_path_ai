import { useLanguage } from "../../hooks/useLanguage.js";
import OverviewFeature from "../../components/ui/OverviewFeature";
import { Link } from "react-router";
import { faArrowRight, faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../components/ui/SharedUi";
import { learningStep } from "./learningStep";
import "./LearnerWorkspace.css";

export function LearnerPageHeader({ title, description, children }) {
  return (
    <header className="learner-page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="learner-heading-actions">{children}</div>}
    </header>
  );
}

export function LearnerNextStep({ journey, lesson, headingId, onRoadmap = false, compact = false }) {
  const { t } = useLanguage();
  const step = learningStep(journey, lesson, t);
  const isWaiting = journey.step === "missing_placement" || journey.step === "missing_curriculum";
  const showSkills = onRoadmap && step.href === "/dashboard/path";
  if (!onRoadmap && !compact) {
    return <OverviewFeature label={step.label ?? t("Up next", "الخطوة التالية")}
      title={step.title} headingId={headingId} description={step.detail}
      to={step.href} action={step.action}>
      {step.isLesson && <Link className="ask" to={step.href + "#lesson-tutor"}>{t("Ask AI Tutor", "اسأل المعلّم الذكي")}</Link>}
    </OverviewFeature>;
  }
  return (
    <section className="learner-next-step" data-waiting={isWaiting} aria-labelledby={headingId}>
      <div>
        {step.label && <p className="learner-next-context">{step.label}</p>}
        <h2 id={headingId}>{isWaiting && <Icon icon={faCircleInfo} />} {step.title}</h2>
        <p>{step.detail}</p>
      </div>
      <Link className={isWaiting ? "btn btn-outline" : "btn btn-primary"} to={showSkills ? "/dashboard/skills" : step.href}>
        {showSkills ? t("View skills", "عرض المهارات") : step.action} <Icon icon={faArrowRight} />
      </Link>
    </section>
  );
}
