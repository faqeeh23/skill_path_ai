import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";

import { LearnerPageHeader } from "../LearnerWorkspace";
import AssessmentAttempt from "../components/AssessmentAttempt";
import "./AssessmentAttempt.css";

function Resume({ id, onBack }) {
  const resource = useResource(`/api/student/assessment-attempts/${id}`);
  return (
    <ResourceState resource={resource}>
      {resource.data && (
        <AssessmentAttempt
          key={resource.data.id}
          initial={resource.data}
          onBack={onBack}
        />
      )}
    </ResourceState>
  );
}
export default function AssessmentPage() {
  const [params, setParams] = useSearchParams();
  const resource = useResource("/api/student/assessments");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  async function start(quiz) {
    setBusy(quiz.id);
    setError("");
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `/api/student/assessments/${quiz.id}/attempts`,
      );
      setParams({ attempt: String(data.id) });
    } catch (failure) {
      setError(
        failure.response?.data?.message ??
          "Unable to start or resume this assessment.",
      );
    } finally {
      setBusy(null);
    }
  }
  function back() {
    setParams({});
    resource.refresh();
  }
  if (params.get("attempt"))
    return <Resume id={params.get("attempt")} onBack={back} />;
  const quizzes = (resource.data?.quizzes ?? []).filter(
    (q) =>
      (!params.get("quiz") || String(q.id) === params.get("quiz")) &&
      (!params.get("skill") ||
        q.purpose === "placement" ||
        String(q.skill_id) === params.get("skill")),
  );
  const attempts = resource.data?.attempts ?? [];
  const placement = resource.data?.journey;
  const requiresPlacement = ["placement", "missing_placement"].includes(placement?.step);
  const filtered = params.has("quiz") || params.has("skill");

  return (
    <div className="learner-workspace learner-account-page">
      <LearnerPageHeader title="Assessments and evidence" description="Find your starting point with placement, then check your progress with skill assessments.">
        <Link className="btn btn-outline" to="/dashboard/skills">View skill evidence</Link>
      </LearnerPageHeader>
      <Notice error>{error}</Notice>
      <ResourceState resource={resource}>
        {placement?.step === "select_path" ? (
          <section className="learner-panel learner-panel-body">
            <h2>{placement.title}</h2>
            <p>Choose a path to see its placement assessment and skill checkpoints.</p>
            <Link className="btn btn-primary" to={placement.href}>Explore learning paths</Link>
          </section>
        ) : <>
        {placement?.step === "missing_placement" && <p className="learner-inline-note"><strong>Placement is unavailable for this path.</strong> You can review past attempts while you wait.</p>}
        <section className="learner-panel" aria-labelledby="assessment-catalog-heading">
          <header className="learner-panel-heading">
            <h2 id="assessment-catalog-heading">{filtered ? "Matching assessments" : "Assessments for your path"}</h2>
            {filtered && <button type="button" className="btn btn-outline" onClick={back}>Show all assessments</button>}
          </header>
          {quizzes.length ? <ul className="learner-records">
            {quizzes.map((quiz) => {
              const resumable = attempts.find((attempt) => attempt.quiz_id === quiz.id && attempt.resumable);
              const latest = attempts.find((attempt) => attempt.quiz_id === quiz.id);
              const capped = quiz.max_attempts != null && quiz.attempts_used >= quiz.max_attempts;
              const locked = quiz.purpose !== "placement" && requiresPlacement;
              const notice = capped ? "Attempt limit reached" : locked ? "Complete placement first" : null;
              return <li className="learner-record learner-assessment-record" key={quiz.id}>
                <div>
                  <h3>{quiz.title}</h3>
                  <p>{quiz.purpose === "placement" ? "Placement assessment" : "Skill checkpoint"}</p>
                </div>
                <div className="learner-assessment-meta">
                  <span>{quiz.time_limit_minutes ?? 10} min</span>
                  {quiz.max_attempts != null && <span>{quiz.attempts_used} / {quiz.max_attempts} attempts used</span>}
                </div>
                <div className="learner-record-action">
                  {resumable ? <Link className="btn btn-primary" to={`/dashboard/assessment?attempt=${resumable.id}`}>Resume attempt</Link>
                    : notice ? <>
                      <span className="learner-muted">{notice}</span>
                      {latest && <Link to={`/dashboard/assessment?attempt=${latest.id}`}>{latest.submitted_at ? "Review last result" : "Open last attempt"}</Link>}
                    </> : <button type="button" className="btn btn-primary" disabled={busy !== null} onClick={() => start(quiz)}>
                      {busy === quiz.id ? "Opening…" : quiz.purpose === "placement" ? "Start placement" : "Start checkpoint"}
                    </button>}
                </div>
              </li>;
            })}
          </ul> : <p className="learner-panel-body learner-muted">{filtered ? "No published assessment matches this view." : "Published assessments will appear here when available."}</p>}
          {quizzes.length > 0 && <details className="learner-panel-disclosure">
            <summary>How timed attempts work</summary>
            <p>When time runs out, saved answers are scored and unanswered questions count as incorrect. Expired attempts count toward the limit.</p>
          </details>}
        </section>

        <section className="learner-panel" aria-labelledby="assessment-history-heading">
          <header className="learner-panel-heading"><h2 id="assessment-history-heading">Recent attempts</h2></header>
          {attempts.length > 0 ? <ul className="learner-records">
            {attempts.map((attempt) => (
              <li className="learner-record learner-assessment-record" key={attempt.id}>
                <h3>{attempt.title}</h3>
                <span className="learner-state" data-state={attempt.submitted_at ? "submitted" : attempt.resumable ? "in_progress" : "expired"}>
                  {attempt.submitted_at ? "Submitted" : attempt.resumable ? "In progress" : "Time expired"}
                </span>
                <Link className="btn btn-outline" to={`/dashboard/assessment?attempt=${attempt.id}`}>
                  {attempt.submitted_at ? "Review result" : attempt.resumable ? "Resume attempt" : "View result"}
                </Link>
              </li>
            ))}
          </ul> : <p className="learner-panel-body learner-muted">Your attempts and results will appear here after you start an assessment.</p>}
        </section>
        </>}
      </ResourceState>
    </div>
  );
}
