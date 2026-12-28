import { useEffect, useRef } from "react";
import { Link, Navigate } from "react-router";
import { Ring } from "../../../components/ui/WorkspacePrimitives";
import { useResource } from "../../learning/hooks/useResource";
import { learningStep } from "../learningStep";

const percent = (value) =>
  value == null ? "Not assessed" : `${Math.round(value * 100)}%`;

export default function AssessmentResults({ result, onBack, attempt = {} }) {
  const resource = useResource("/api/student/journey");
  return <ResultSummary result={result} onBack={onBack} attempt={attempt} resource={resource} />;
}

export function ResultSummary({ result, onBack, attempt, resource }) {
  const placement = attempt.purpose === "placement";
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  const next = resource.data?.enrollment_id === attempt.enrollment_id ? resource.data?.journey : null;
  const step = next && learningStep(next);
  if (placement && step?.isLesson && !attempt.submitted_at && next.placement_attempt_id === attempt.id) {
    return <Navigate replace to={step.href} state={{
      placementAttemptId: attempt.id, expired: result.expired, placementScore: result.score,
    }} />;
  }

  return (
    <section className="learning-section assessment-results">
      <header className="quiz-score">
        {result.score != null && <Ring value={Math.round(result.score * 100)} />}
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {result.expired ? "Time’s up — quiz submitted" : placement ? "Placement completed" : "Quiz completed"}
          </h1>
          <p>{attempt.title && <strong>{attempt.title} · </strong>}{result.earned} of {result.total} points</p>
          {result.expired && <p>Only answers saved before time ran out were scored. This attempt counts toward your limit.</p>}
        </div>
      </header>

      {resource.loading && <p role="status">Finding your next step…</p>}
      {resource.error && <p role="alert">Your score is saved. <button className="btn btn-outline" onClick={resource.refresh}>Retry loading your plan</button></p>}
      {step && (
        <div className="learner-next-step">
          <div>
            <h2>{step.isLesson ? `Next lesson · ${step.title}` : step.title}</h2>
            <p>{next.step === "missing_curriculum" ? next.detail : step.detail}</p>
          </div>
          {step.href && <Link className="btn btn-primary" to={step.href}>{step.action}</Link>}
        </div>
      )}

      {result.skill_changes?.length > 0 && (
        <section aria-labelledby="quiz-skills-heading">
          <h2 id="quiz-skills-heading">How your skills changed</h2>
          <p>Your skill level combines this quiz with earlier results.</p>
          <ul className="quiz-skills">
            {result.skill_changes.map((skill) => {
              const gained = skill.target != null && (skill.previous ?? 0) < skill.target && skill.mastery_after >= skill.target;
              return (
                <li key={skill.skill_id}>
                  <div>
                    <strong>{skill.name ?? `Skill ${skill.skill_id}`}</strong>
                    {gained && <span className="gainedTile">Target reached</span>}
                  </div>
                  <dl>
                    <div><dt>This quiz</dt><dd>{percent(skill.measured)}</dd></div>
                    <div><dt>Previous level</dt><dd>{percent(skill.previous)}</dd></div>
                    <div><dt>Updated level</dt><dd>{percent(skill.mastery_after)}</dd></div>
                    <div><dt>Target</dt><dd>{skill.target == null ? "None" : percent(skill.target)}
                      {skill.gap_after > 0 && ` · ${Math.round(skill.gap_after * 100)} points to go`}</dd></div>
                  </dl>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <div className="sp-actions">
        <button className="btn btn-outline" onClick={onBack}>Back to quizzes</button>
        {step?.href !== "/dashboard/path" && <Link to="/dashboard/path">My learning path</Link>}
        {step?.href !== "/dashboard/skills" && <Link to="/dashboard/skills">View skills</Link>}
      </div>
    </section>
  );
}
