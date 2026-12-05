import { Link } from "react-router";
import { faArrowRight, faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../components/ui/SharedUi";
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

const nextSteps = {
  select_path: ["Choose a learning path", "/dashboard/onboarding"],
  placement: ["Start placement"],
  missing_placement: ["Explore learning paths"],
  missing_curriculum: ["View roadmap"],
  checkpoint: ["Open checkpoint"],
  project: ["Open project idea"],
  complete: ["View progress"],
};

const waitingDetails = {
  missing_placement: "This path doesn’t have a placement assessment yet. You can review its skills or explore another path.",
  missing_curriculum: "Your placement results are saved. This path is waiting for lessons to become available.",
};

export function LearnerNextStep({ journey, lesson, headingId, onRoadmap = false }) {
  const [label, destination] = nextSteps[journey.step] ?? [
    journey.lesson_id ? (lesson?.resume_at ? "Resume lesson" : "Open lesson") : "View skill evidence",
  ];
  const isWaiting = Boolean(waitingDetails[journey.step]);
  const showEvidence = onRoadmap && isWaiting;
  const href = showEvidence ? "/dashboard/skills" : destination ?? journey.href;
  return (
    <section className="learner-next-step" data-waiting={isWaiting} aria-labelledby={headingId}>
      <div>
        <h2 id={headingId}>{isWaiting && <Icon icon={faCircleInfo} />} {journey.title}</h2>
        {lesson && journey.lesson_id === lesson.id && <p className="learner-next-lesson">{lesson.title}</p>}
        <p>{waitingDetails[journey.step] ?? journey.detail}</p>
      </div>
      <Link className={isWaiting ? "btn btn-outline" : "btn btn-primary"} to={href}>
        {showEvidence ? "View skill evidence" : label} <Icon icon={faArrowRight} />
      </Link>
    </section>
  );
}
