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
    <>
      {resource.error && <button className="btn btn-outline" onClick={onBack}>Back to quizzes</button>}
      <ResourceState resource={resource}>
        {resource.data && (
          <AssessmentAttempt
            key={resource.data.id}
            initial={resource.data}
            onBack={onBack}
          />
        )}
      </ResourceState>
    </>
  );
}
export default function AssessmentPage() {
  const [params, setParams] = useSearchParams();
  const attemptId = params.get("attempt");
  if (attemptId && /^[1-9]\d*$/.test(attemptId)) return <Resume id={attemptId} onBack={() => setParams({}, { replace: true })} />;
  return <AssessmentCatalog params={params} setParams={setParams} />;
}

function AssessmentCatalog({ params, setParams }) {
  const resource = useResource("/api/student/assessments");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  async function start(quiz) {
    setBusy(quiz.id);
    setError(null);
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `/api/student/assessments/${quiz.id}/attempts`,
      );
      setParams({ attempt: String(data.id) });
    } catch (failure) {
      const data = failure.response?.data;
      setError({
        quizId: quiz.id,
        message: data?.message ?? "Unable to open this quiz. Try again.",
        needsLesson: data?.reason === "checkpoint_locked",
        needsPlan: ["trial_available", "subscription_required"].includes(data?.reason),
      });
    } finally {
      setBusy(null);
    }
  }
  function back() {
    setError(null);
    setParams({});
  }
  const attempts = resource.data?.attempts ?? [];
  const journey = resource.data?.journey;
  const requiresPlacement = ["placement", "missing_placement"].includes(journey?.step);
  const filtered = params.has("quiz") || params.has("skill");
  const quizzes = (resource.data?.quizzes ?? []).filter(
    (q) =>
      (!params.get("quiz") || String(q.id) === params.get("quiz")) &&
      (!params.get("skill") ||
        q.purpose === "placement" ||
        String(q.skill_id) === params.get("skill")),
  ).sort((a, b) => priority(a) - priority(b));

  function priority(quiz) {
    if (attempts.some((attempt) => attempt.quiz_id === quiz.id && attempt.resumable)) return 0;
    return quiz.id === journey.quiz_id ? 1 : 2;
  }

  return (
    <div className="learner-workspace learner-account-page">
      <LearnerPageHeader title="Quizzes" description={requiresPlacement
        ? "Take the placement quiz first so we can choose lessons for your skill level."
        : "Use skill quizzes to check your understanding and find out what to practice next."}>
        <Link className="btn btn-outline" to="/dashboard/path">My learning path</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        {journey?.step === "select_path" ? (
          <section className="learner-panel learner-panel-body">
            <h2>{journey.title}</h2>
            <p>Choose a path to see its quizzes.</p>
            <Link className="btn btn-primary" to={journey.href}>Explore learning paths</Link>
          </section>
        ) : <>
        {journey?.step === "missing_placement" && <p className="learner-inline-note"><strong>The placement quiz isn’t available yet.</strong> Check back later or review past attempts below.</p>}
        {journey?.step === "placement" && !quizzes.some((quiz) => quiz.id === journey.quiz_id) &&
          <p className="learner-inline-note">Complete placement to unlock skill quizzes. <Link to={journey.href}>View placement quiz</Link></p>}
        <section className="learner-panel" aria-labelledby="assessment-catalog-heading">
          <header className="learner-panel-heading">
            <h2 id="assessment-catalog-heading">{params.has("quiz") ? "Quiz details" : filtered ? "Quizzes for this skill" : "Quizzes for your path"}</h2>
            {filtered && <button type="button" className="btn btn-outline" onClick={back}>Show all quizzes</button>}
          </header>
          {quizzes.length > 0 && <p className="quiz-timing-note">
            <strong>The timer starts when you select Start or Retake.</strong> Leaving won’t pause it. When time runs out, saved answers are scored and unanswered questions count as incorrect.
          </p>}
          {quizzes.length ? <ul className="learner-records">
            {quizzes.map((quiz) => {
              const resumable = attempts.find((attempt) => attempt.quiz_id === quiz.id && attempt.resumable);
              const latest = attempts.find((attempt) => attempt.quiz_id === quiz.id);
              const capped = quiz.max_attempts > 0 && quiz.attempts_used >= quiz.max_attempts;
              const locked = quiz.purpose !== "placement" && requiresPlacement;
              const notice = capped ? "Attempt limit reached" : locked ? "Complete placement first" : quiz.questions_count === 0 ? "No questions available yet" : null;
              const recommended = quiz.id === journey.quiz_id;
              const placement = quiz.purpose === "placement";
              return <li className="learner-record learner-assessment-record" key={quiz.id} data-priority={Boolean(resumable || recommended)}>
                <div>
                  <h3>{quiz.title}</h3>
                  <p>{placement ? "Placement quiz" : "Skill quiz"}{resumable ? " · In progress" : recommended && !notice ? " · Recommended next" : ""}</p>
                </div>
                <div className="learner-assessment-meta">
                  <span>{quiz.time_limit_minutes ?? 10} min limit</span>
                  {!resumable && quiz.questions_count > 0 && <span>{placement && "Up to "}{quiz.questions_count} {quiz.questions_count === 1 ? "question" : "questions"}</span>}
                  {quiz.max_attempts > 0 && <span>{quiz.attempts_used} / {quiz.max_attempts} attempts used</span>}
                </div>
                <div className="learner-record-action">
                  {resumable ? <Link className="btn btn-primary" to={`/dashboard/assessment?attempt=${resumable.id}`}>Resume quiz</Link>
                    : notice ? <>
                      <span className="learner-muted">{notice}</span>
                      {latest && <Link to={`/dashboard/assessment?attempt=${latest.id}`}>{latest.submitted_at ? "Review last result" : "Open last attempt"}</Link>}
                    </> : <button type="button" className={recommended || quizzes.length === 1 ? "btn btn-primary" : "btn btn-outline"} disabled={busy !== null} onClick={() => start(quiz)}>
                      {busy === quiz.id ? "Opening…" : placement ? "Start placement quiz" : quiz.attempts_used ? "Retake quiz" : "Start quiz"}
                    </button>}
                </div>
                {error?.quizId === quiz.id && <div className="quiz-start-error">
                  <Notice error>{error.needsLesson ? "Unlock a lesson for this skill before taking the quiz." : error.message}</Notice>
                  {error.needsLesson && <Link to={`/dashboard/path?skill=${quiz.skill_id}`}>Find a lesson for this skill</Link>}
                  {error.needsPlan && <Link to="/dashboard/billing">Review learning access</Link>}
                </div>}
              </li>;
            })}
          </ul> : <div className="learner-panel-body">
            <p>{filtered ? "No quizzes match this selection." : "There are no quizzes available for this path yet."}</p>
            {journey?.lesson_id && <Link to={journey.href}>Continue to {journey.lesson_title}</Link>}
          </div>}
        </section>

        <section className="learner-panel" aria-labelledby="assessment-history-heading">
          <header className="learner-panel-heading"><h2 id="assessment-history-heading">Recent attempts</h2>
            {journey?.placement_attempt_id && <Link to={`/dashboard/assessment?attempt=${journey.placement_attempt_id}`}>Review placement result</Link>}
          </header>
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
          </ul> : <p className="learner-panel-body learner-muted">Your results will appear here after your first quiz.</p>}
        </section>
        </>}
      </ResourceState>
    </div>
  );
}
