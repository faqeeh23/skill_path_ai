import { useRef, useState } from "react";
import { useResource } from "../hooks/useResource";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { Notice } from "../../../components/ui/SharedUi";
export default function QuizGeneration({
  base = "/api/instructor",
  skillsUrl = `${base}/skills`,
  initialSkill = "",
  emptyMessage,
  onQueued,
}) {
  const requests = useResource(`${base}/quiz-generation-requests`, 5000);
  const skills = useResource(skillsUrl);
  const [skill, setSkill] = useState(initialSkill);
  const [count, setCount] = useState("20");
  const countInput = useRef(null);
  const total = Number(count);
  const validCount = Number.isInteger(total) && total >= 1 && total <= 40;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  async function generate(event) {
    event.preventDefault();
    if (!canGenerate) return;
    setBusy(true);
    setResult(null);
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `${base}/skills/${skill}/quizzes/generate`,
        { question_count: total },
      );
      setResult({ message: data.message });
      requests.refresh();
      onQueued?.();
    } catch (failure) {
      if (failure.response?.status === 409) skills.refresh();
      setResult({
        error: true,
        message:
          failure.response?.data?.message ??
          "Generation could not be queued. Please retry.",
      });
    } finally {
      setBusy(false);
    }
  }
  const catalog = Array.isArray(skills.data)
    ? skills.data
    : (skills.data?.skills ?? skills.data?.data ?? []);
  const options = catalog.filter((option) => option.has_context !== false && !option.draft_id);
  const selectedSkill = options.some((option) => String(option.id) === skill)
    ? skill
    : "";
  const pending = requests.data?.some((request) => String(request.skill_id) === selectedSkill && ["queued", "running"].includes(request.status));
  const configured = skills.data?.ai_configured !== false;
  const canGenerate = configured && !busy && !pending && Boolean(selectedSkill) && validCount;
  return (
    <section className="sp-panel">
      <h2>Generate a skill assessment</h2>
      <p>
        Choose a skill and generate 1–40 questions from published lessons. Review the draft before publishing.
      </p>
      <form className="learning-inline-form sp-form" onSubmit={generate}>
        <label>
          Skill
          <select
            required
            value={selectedSkill}
            disabled={busy || options.length === 0}
            onChange={(e) => setSkill(e.target.value)}
          >
            <option value="">
              {skills.loading
                ? "Loading skills…"
                : options.length === 0
                  ? "No skills available"
                  : "Choose a skill"}
            </option>
            {options.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>Number of questions
          <input ref={countInput} type="number" name="question_count" min={1} max={40} step={1} required
            value={count} disabled={busy} aria-invalid={!validCount}
            onChange={(event) => setCount(event.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={!canGenerate}>
          {busy ? "Queuing…" : pending ? "Generation in progress" : "Generate questions"}
        </button>
      </form>
      {!validCount && <p role="alert">Enter a whole number from 1 to 40.</p>}
      {!configured && <Notice error>AI generation is not configured.</Notice>}
      {!skills.loading && !skills.error && options.length === 0 && emptyMessage}
      {skills.error && <Notice error>{skills.error}</Notice>}
      {result && <Notice error={result.error}>{result.message}</Notice>}
      <section className="learning-section"><h3>Generation requests</h3><p>Requests survive leaving this page. Failed requests can be retried by choosing their skill above; the same request is reused.</p>
        {requests.error && <Notice error>{requests.error}</Notice>}
        <ul className="learning-rows">{requests.data?.map(request => <li className="learning-row" key={request.id}>
          <div>
            <strong>{catalog.find(item => item.id === request.skill_id)?.name ?? `Skill ${request.skill_id}`}</strong>
            <span> · {request.question_count ?? 20} {request.question_count === 1 ? "question" : "questions"} </span>
            <span className="learning-status" data-status={request.status}>{request.status}</span>
            {request.error && <p>{request.error}</p>}
          </div>
          {request.status === "failed" && options.some(item => item.id === request.skill_id) &&
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => {
              setSkill(String(request.skill_id));
              setCount(String(request.question_count ?? 20));
              setResult(null);
              countInput.current?.focus();
            }}>Use these settings</button>}
          {request.quiz_id && <a className="btn btn-outline" href={`${base.includes("instructor") ? "/instructor/quizzes" : "/admin/assessments"}?edit=${request.quiz_id}`}>Review draft</a>}
        </li>)}</ul>
      </section>
    </section>
  );
}
