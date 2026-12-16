import { useState } from "react";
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
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  async function generate(event) {
    event.preventDefault();
    if (busy || !selectedSkill) return;
    setBusy(true);
    setResult(null);
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `${base}/skills/${skill}/quizzes/generate`,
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
  const options = Array.isArray(skills.data)
    ? skills.data
    : (skills.data?.data ?? []);
  const selectedSkill = options.some((option) => String(option.id) === skill)
    ? skill
    : "";
  return (
    <section className="sp-panel">
      <h2>Generate a skill assessment</h2>
      <p>
        Use published lesson content to prepare a 20-question checkpoint draft. Review every
        question before publishing.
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
        <button className="btn btn-primary" disabled={busy || !selectedSkill}>
          {busy ? "Queuing…" : "Generate draft"}
        </button>
      </form>
      {!skills.loading && !skills.error && options.length === 0 && emptyMessage}
      {skills.error && <Notice error>{skills.error}</Notice>}
      {result && <Notice error={result.error}>{result.message}</Notice>}
      <section className="learning-section"><h3>Generation requests</h3><p>Requests survive leaving this page. Failed requests can be retried by choosing their skill above; the same request is reused.</p>
        {requests.error && <Notice error>{requests.error}</Notice>}
        <ul className="learning-rows">{requests.data?.map(request => <li className="learning-row" key={request.id}><div><strong>{options.find(skill => skill.id === request.skill_id)?.name ?? `Skill ${request.skill_id}`}</strong><span className="learning-status" data-status={request.status}>{request.status}</span>{request.error && <p>{request.error}</p>}</div>{request.quiz_id && <a className="btn btn-outline" href={`${base.includes("instructor") ? "/instructor/quizzes" : "/admin/assessments"}?edit=${request.quiz_id}`}>Review draft</a>}</li>)}</ul>
      </section>
    </section>
  );
}
