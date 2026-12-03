import { useEffect, useState } from "react";
import api from "../../services/api";
import { Header, Notice } from "../../../components/ui/SharedUi";

export default function AssessmentPage() {
  const [quizzes, setQuizzes] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/api/student/assessments", { signal: controller.signal })
      .then(({ data }) => setQuizzes(data))
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Select a learning path before starting an assessment.");
      });
    return () => controller.abort();
  }, []);
  async function start(quiz) {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(
        `/api/student/assessments/${quiz.id}/attempts`,
      );
      setAttempt(data);
      setAnswers({});
      setResult(null);
    } catch (failure) {
      setError(
        failure.response?.data?.message ?? "Unable to start assessment.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(
        `/api/student/assessment-attempts/${attempt.id}/submit`,
        { answers },
      );
      setResult(data);
      setAttempt(null);
    } catch (failure) {
      setError(failure.response?.data?.message ?? "Unable to submit answers.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header title="Skill assessments">
        Your answers are scored against the published assessment on the server.
      </Header>
      <Notice error>{error}</Notice>
      {result && (
        <section className="sp-panel">
          <h2>Assessment complete</h2>
          <p>
            {Math.round(result.score * 100)}% · {result.earned} / {result.total}{" "}
            points
          </p>
          <p>
            Your skill evidence and lesson recommendations have been updated.
          </p>
        </section>
      )}
      {!quizzes && !error && <p role="status">Loading assessments…</p>}
      {!attempt &&
        quizzes?.map((quiz) => (
          <section className="sp-panel" key={quiz.id}>
            <h2>{quiz.title}</h2>
            <p>{quiz.time_limit_minutes ?? 10} minutes</p>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => start(quiz)}
            >
              Start assessment
            </button>
          </section>
        ))}
      {quizzes?.length === 0 && (
        <p>No published assessments are available for this path yet.</p>
      )}
      {attempt && (
        <form className="sp-panel sp-form" onSubmit={submit}>
          <p>
            Started {new Date(attempt.started_at).toLocaleTimeString()}. Time
            limit: {attempt.time_limit_minutes} minutes. Unanswered questions
            count as incorrect.
          </p>
          {attempt.questions.map((question) => (
            <fieldset key={question.id}>
              <legend>
                {question.text} ({question.points} points)
              </legend>
              {question.options.map((option) => (
                <label className="sp-check" key={option.id}>
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    checked={answers[question.id] === option.id}
                    onChange={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: option.id,
                      }))
                    }
                  />
                  {option.text}
                </label>
              ))}
            </fieldset>
          ))}
          <button className="btn btn-primary" disabled={busy}>
            Submit answers
          </button>
        </form>
      )}
    </>
  );
}
