import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { Confirm, Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";

import { LearnerPageHeader } from "../LearnerWorkspace";

const percent = (value) =>
  value == null ? "Not assessed" : `${Math.round(value * 100)}%`;
function Results({ result, onBack }) {
  return (
    <section className="learning-section">
      <h2>
        {result.expired
          ? "Time ended — saved answers submitted"
          : "Assessment submitted"}
      </h2>
      <p>
        {percent(result.score)} · {result.earned} of {result.total} weighted
        points.
      </p>
      {result.expired && (
        <p>
          Only answers saved before the server deadline were scored. This
          attempt counts toward the limit.
        </p>
      )}
      {result.skill_changes?.length > 0 && (
        <div className="skill-table-wrap">
          <table className="skill-table">
            <caption>
              How this assessment changed your evidence. A result is not an
              implementation certificate.
            </caption>
            <thead>
              <tr>
                <th>Skill</th>
                <th>Before</th>
                <th>Measured / after EMA</th>
                <th>Target / remaining gap</th>
              </tr>
            </thead>
            <tbody>
              {result.skill_changes.map((skill) => (
                <tr key={skill.skill_id}>
                  <th scope="row">{skill.name ?? `Skill ${skill.skill_id}`}</th>
                  <td>{percent(skill.previous)}</td>
                  <td>
                    {percent(skill.measured)} / {percent(skill.mastery_after)}
                  </td>
                  <td>
                    {percent(skill.target)} /{" "}
                    {skill.gap_after == null
                      ? "No path target"
                      : `${Math.round(skill.gap_after * 100)} points`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="sp-actions">
        <Link className="btn btn-accent" to="/dashboard/skills">
          Review skill analysis
        </Link>
        <Link className="btn btn-outline" to="/dashboard/path">
          See updated recommendations
        </Link>
        <button className="btn btn-ghost" onClick={onBack}>
          Assessment history
        </button>
      </div>
    </section>
  );
}
function Attempt({ initial, onBack }) {
  const [answers, setAnswers] = useState(initial.draft_answers ?? {});
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState("Saved answers loaded");
  const [error, setError] = useState("");
  const [result, setResult] = useState(initial.result);
  const writes = useRef(Promise.resolve());
  const revision = useRef(Number(initial.draft_revision));
  const [deadline] = useState(
    () =>
      Date.now() +
      Math.max(
        0,
        Date.parse(initial.expires_at) - Date.parse(initial.server_now),
      ),
  );
  const heading = useRef(null);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const question = initial.questions[index];
  useEffect(() => {
    if (result || initial.submitted_at) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [result, initial.submitted_at]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);
  useEffect(() => {
    if (remaining > 0 || result || initial.submitted_at) return;
    const controller = new AbortController();
    async function finish() {
      try {
        const { data } = await api.get(
          `/api/student/assessment-attempts/${initial.id}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted && data.result) setResult(data.result);
      } catch {
        if (!controller.signal.aborted)
          setError(
            "Time ended. Reconnect or refresh to retrieve the server outcome. Your saved answers are retained.",
          );
      }
    }
    void finish();
    const poll = setInterval(finish, 3000);
    return () => {
      controller.abort();
      clearInterval(poll);
    };
  }, [remaining, result, initial.id, initial.submitted_at]);
  function persist(next) {
    setSaveState("Saving answers…");
    writes.current = writes.current
      .catch(() => {})
      .then(async () => {
        await getCsrfCookie();
        const { data } = await api.put(
          `/api/student/assessment-attempts/${initial.id}/draft`,
          { answers: next, revision: revision.current },
        );
        revision.current = data.revision;
        setSaveState("All changes saved");
      })
      .catch((failure) => {
        setSaveState("Answers not saved");
        setError(
          failure.response?.data?.message ??
            "Reconnect and retry saving before the deadline.",
        );
        throw failure;
      });
    writes.current.catch(() => {});
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      await writes.current.catch(() => {});
      await getCsrfCookie();
      const { data } = await api.post(
        `/api/student/assessment-attempts/${initial.id}/submit`,
        { answers },
      );
      setResult(data);
      setConfirm(false);
    } catch (failure) {
      setConfirm(false);
      setError(
        failure.response?.data?.message ??
          "Unable to submit. Your answers remain here for retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (result) return <Results result={result} onBack={onBack} />;
  if (initial.submitted_at)
    return (
      <section className="learning-section">
        <h2>Historical attempt submitted</h2>
        <p>
          The original stored result is unavailable. No score has been invented.
          Your current skill evidence is available separately.
        </p>
        <Link to="/dashboard/skills">View recorded evidence</Link>
        <button className="btn btn-outline" onClick={onBack}>
          Return to assessments
        </button>
      </section>
    );
  return (
    <>
      <header className="product-heading">
        <h1>{initial.title}</h1>
        <p>
          {initial.purpose === "placement"
            ? "Placement measures previously unassessed required skills."
            : "Checkpoint practice can recommend remediation after two wrong answers for a skill."}
        </p>
        <p>
          Time ends on the server. The last saved answers are submitted
          automatically and this attempt counts toward your limit.
        </p>
      </header>
      <Notice error>{error}</Notice>
      <div className="learning-assessment-layout">
        <section className="sp-panel">
          <p>
            Question {index + 1} of {initial.questions.length}
          </p>
          <h2 ref={heading} tabIndex={-1}>
            {question?.text}
          </h2>
          <fieldset disabled={busy || remaining === 0}>
            <legend>Choose one answer</legend>
            {question?.options.map((option) => (
              <label className="learning-answer-option" key={option.id}>
                <input
                  type="radio"
                  name={`question-${question.id}`}
                  checked={answers[question.id] === option.id}
                  onChange={() => {
                    const next = { ...answers, [question.id]: option.id };
                    setAnswers(next);
                    persist(next);
                  }}
                />
                <span>{option.text}</span>
              </label>
            ))}
          </fieldset>
          <div className="sp-actions">
            <button
              className="btn btn-outline"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              Previous
            </button>
            <button
              className="btn btn-outline"
              disabled={index >= initial.questions.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              Next
            </button>
            <button
              className="btn btn-primary"
              disabled={busy || remaining === 0}
              onClick={() => setConfirm(true)}
            >
              Review and submit
            </button>
          </div>
          <p role="status">{saveState}</p>
          {saveState === "Answers not saved" && remaining > 0 && (
            <button
              className="btn btn-outline"
              onClick={() => persist(answers)}
            >
              Retry saving
            </button>
          )}
        </section>
        <aside className="sp-panel learning-assessment-aside">
          <h2>Time remaining</h2>
          <p
            className="learning-timer"
            role="timer"
            aria-label="Time remaining"
          >
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </p>
          {remaining === 0 && (
            <p role="status">Retrieving the saved-answer result…</p>
          )}
          <p>
            {Object.values(answers).filter((v) => v != null).length} of{" "}
            {initial.questions.length} answered
          </p>
          <nav className="learning-question-nav" aria-label="Questions">
            {initial.questions.map((q, i) => (
              <button
                key={q.id}
                aria-current={i === index ? "step" : undefined}
                aria-label={`Question ${i + 1}${answers[q.id] ? ", answered" : ", unanswered"}`}
                onClick={() => setIndex(i)}
              >
                {i + 1}
              </button>
            ))}
          </nav>
          <button className="btn btn-ghost" onClick={onBack}>
            Leave and resume later
          </button>
          <p>The timer continues when you leave.</p>
        </aside>
      </div>
      {confirm && (
        <Confirm
          title="Submit your assessment?"
          label="Submit answers"
          busy={busy}
          onConfirm={submit}
          onCancel={() => setConfirm(false)}
        >
          <p>
            {initial.questions.length -
              Object.values(answers).filter((v) => v != null).length}{" "}
            unanswered questions count as incorrect. Submission cannot be
            changed.
          </p>
        </Confirm>
      )}
    </>
  );
}
function Resume({ id, onBack }) {
  const resource = useResource(`/api/student/assessment-attempts/${id}`);
  return (
    <ResourceState resource={resource}>
      {resource.data && (
        <Attempt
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
                <span className="learner-state" data-state={attempt.submitted_at ? "mastered" : undefined}>
                  {attempt.submitted_at ? "Submitted" : attempt.resumable ? "In progress" : "Time expired"}
                </span>
                <Link className="btn btn-outline" to={`/dashboard/assessment?attempt=${attempt.id}`}>
                  {attempt.submitted_at ? "Review result" : attempt.resumable ? "Resume attempt" : "View result"}
                </Link>
              </li>
            ))}
          </ul> : <p className="learner-panel-body learner-muted">Your attempts and results will appear here after you start an assessment.</p>}
        </section>
      </ResourceState>
    </div>
  );
}
