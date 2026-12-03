import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { Header, Notice, Confirm } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";

function Attempt({ initial, onBack }) {
  const [answers, setAnswers] = useState(initial.draft_answers ?? {});
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState("All changes saved");
  const [error, setError] = useState("");
  const [result, setResult] = useState(initial.result ?? null);
  const writes = useRef(Promise.resolve());
  const revision = useRef(Number(initial.draft_revision));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.max(
    0,
    Math.floor(
      (Date.parse(initial.started_at) +
        initial.time_limit_minutes * 60000 -
        now) /
        1000,
    ),
  );
  const question = initial.questions[index];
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
            "Unable to save answers. Retry before leaving.",
        );
        throw failure;
      });
    writes.current.catch(() => {});
  }
  function choose(option) {
    const next = { ...answers, [question.id]: option };
    setAnswers(next);
    persist(next);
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
        failure.response?.data?.message ?? "Unable to submit assessment.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (result)
    return (
      <section className="sp-panel">
        <h2>Assessment complete</h2>
        <strong className="learning-big-number">
          {Math.round(result.score * 100)}%
        </strong>
        <p>
          {result.earned} of {result.total} points. Your skill evidence and
          recommendations have been updated.
        </p>
        <button className="btn btn-primary" onClick={onBack}>
          Back to assessments
        </button>
      </section>
    );
  if (initial.submitted_at)
    return (
      <section className="sp-panel">
        <h2>This attempt is complete</h2>
        <p>
          Submitted {new Date(initial.submitted_at).toLocaleString()}. You can
          review your updated skill profile.
        </p>
        <button className="btn btn-outline" onClick={onBack}>
          Back to assessments
        </button>
      </section>
    );
  return (
    <>
      <Notice error>{error}</Notice>
      <div className="learning-assessment-layout">
        <section className="sp-panel">
          <span>
            Question {index + 1} of {initial.questions.length}
          </span>
          <h2>{question?.text}</h2>
          {question?.options.map((option) => (
            <label className="learning-answer-option" key={option.id}>
              <input
                type="radio"
                name={`question-${question.id}`}
                disabled={busy || remaining === 0}
                checked={answers[question.id] === option.id}
                onChange={() => choose(option.id)}
              />
              <span>{option.text}</span>
            </label>
          ))}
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
          {saveState === "Answers not saved" && (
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
            data-expired={remaining === 0}
            role="timer"
            aria-label="Time remaining"
          >
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </p>
          {remaining === 0 && (
            <Notice error>
              Time has expired. Answers can no longer be submitted.
            </Notice>
          )}
          <p>
            {Object.keys(answers).length} of {initial.questions.length} answered
          </p>
          <nav
            className="learning-question-nav"
            aria-label="Assessment questions"
          >
            {initial.questions.map((q, i) => (
              <button
                key={q.id}
                aria-current={i === index ? "step" : undefined}
                aria-label={`Question ${i + 1}${answers[q.id] ? " answered" : ""}`}
                onClick={() => setIndex(i)}
              >
                {i + 1}
                {answers[q.id] ? " ✓" : ""}
              </button>
            ))}
          </nav>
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
            {initial.questions.length - Object.keys(answers).length} unanswered
            questions will count as incorrect. Submitted answers cannot be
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
  const quizzes = useResource("/api/student/assessments");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start(quiz) {
    setBusy(true);
    setError("");
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `/api/student/assessments/${quiz.id}/attempts`,
      );
      setParams({ attempt: String(data.id) });
    } catch (failure) {
      setError(
        failure.response?.data?.message ?? "Unable to start this assessment.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header title="Skill assessments">
        Find your starting point and check the skills you have practiced.
      </Header>
      <Notice error>{error}</Notice>
      {params.get("attempt") ? (
        <Resume
          key={params.get("attempt")}
          id={params.get("attempt")}
          onBack={() => setParams({})}
        />
      ) : (
        <ResourceState
          resource={quizzes}
          empty={quizzes.data && !quizzes.data.length}
        >
          <div className="learning-card-grid">
            {quizzes.data?.map((quiz) => (
              <section className="sp-panel" key={quiz.id}>
                <h2>{quiz.title}</h2>
                <p>
                  {quiz.time_limit_minutes ?? 10} minutes ·{" "}
                  {quiz.max_attempts
                    ? `${quiz.max_attempts} attempts allowed`
                    : "No attempt cap"}
                </p>
                <p>
                  Answers save as you work. Starting again resumes an
                  unfinished, unexpired attempt.
                </p>
                <button
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => start(quiz)}
                >
                  Start or resume
                </button>
              </section>
            ))}
          </div>
        </ResourceState>
      )}
    </>
  );
}
