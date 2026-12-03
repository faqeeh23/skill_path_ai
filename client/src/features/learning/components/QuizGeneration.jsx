import { useState } from "react";
import { useResource } from "../hooks/useResource";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { Notice } from "../../../components/ui/SharedUi";
export default function QuizGeneration({ base = "/api/instructor", onQueued }) {
  const skills = useResource(`${base}/skills`);
  const [skill, setSkill] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  async function generate(event) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `${base}/skills/${skill}/quizzes/generate`,
      );
      setResult({ message: data.message });
      onQueued?.();
    } catch (failure) {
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
  return (
    <section className="sp-panel">
      <h2>Generate a skill assessment</h2>
      <p>
        Use published lesson content to prepare an AI draft. Review every
        question before publishing.
      </p>
      <form className="learning-inline-form sp-form" onSubmit={generate}>
        <label>
          Skill
          <select
            required
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
          >
            <option value="">Choose a skill</option>
            {options.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary" disabled={busy || !skill}>
          {busy ? "Queuing…" : "Generate draft"}
        </button>
      </form>
      {skills.error && <Notice error>{skills.error}</Notice>}
      {result && <Notice error={result.error}>{result.message}</Notice>}
    </section>
  );
}
