import { useState } from "react";
import { Header, Notice } from "../../components/ui/SharedUi";
import { useResource } from "../learning/hooks/useResource";
import {
  ResourceState,
  StatusPill,
  Pagination,
} from "../learning/components/FeatureUi";
import QuizGeneration from "../learning/components/QuizGeneration";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";
const question = (skill) => ({
  skill_id: skill,
  text: "",
  explanation: "",
  points: 1,
  options: [
    { text: "", is_correct: true },
    { text: "", is_correct: false },
    { text: "", is_correct: false },
  ],
});
export default function InstructorQuizzes() {
  const [page, setPage] = useState(1);
  const resource = useResource(`/api/instructor/quizzes?page=${page}`, 15000);
  const skills = useResource("/api/instructor/skills");
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  function updateQuestion(index, changes) {
    setEditing((current) => ({
      ...current,
      questions: current.questions.map((q, i) =>
        i === index ? { ...q, ...changes } : q,
      ),
    }));
  }
  async function open(row) {
    try {
      const { data } = await api.get(`/api/instructor/quizzes/${row.id}`);
      setEditing(data);
    } catch {
      setNotice({ error: true, message: "Unable to open this assessment." });
    }
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await getCsrfCookie();
      const payload = {
        title: editing.title,
        skill_id: editing.skill_id,
        path_id: editing.path_id ?? null,
        status: editing.status,
        passing_score: editing.passing_score,
        time_limit_minutes: editing.time_limit_minutes || null,
        max_attempts: editing.max_attempts || null,
        questions: editing.questions.map((q) => ({
          skill_id: q.skill_id,
          text: q.text,
          explanation: q.explanation,
          points: Number(q.points),
          options: q.options.map((o) => ({
            text: o.text,
            is_correct: Boolean(o.is_correct),
          })),
        })),
      };
      await (editing.id
        ? api.put(`/api/instructor/quizzes/${editing.id}`, payload)
        : api.post("/api/instructor/quizzes", payload));
      setEditing(null);
      resource.refresh();
      setNotice({ message: "Assessment saved." });
    } catch (failure) {
      setNotice({
        error: true,
        message:
          Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ??
          failure.response?.data?.message ??
          "Unable to save assessment.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header
        title="Quiz management"
        action={
          <button
            className="btn btn-primary"
            onClick={() =>
              setEditing({
                title: "",
                skill_id: "",
                status: "draft",
                passing_score: 70,
                time_limit_minutes: 10,
                questions: [],
              })
            }
          >
            Write assessment
          </button>
        }
      >
        Generate, review, and publish skill assessments. Existing attempts
        remain protected.
      </Header>
      <QuizGeneration onQueued={resource.refresh} />
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {editing && (
        <form className="sp-panel sp-form" onSubmit={save}>
          <h2>Review assessment</h2>
          <label>
            Title
            <input
              required
              value={editing.title}
              onChange={(e) =>
                setEditing({ ...editing, title: e.target.value })
              }
            />
          </label>
          <div className="sp-form-grid">
            <label>
              Skill
              <select
                required={!editing.path_id}
                value={editing.skill_id ?? ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    skill_id: e.target.value,
                    questions: [],
                  })
                }
              >
                <option value="">Choose skill</option>
                {skills.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Time limit (minutes)
              <input
                type="number"
                min="1"
                max="1440"
                value={editing.time_limit_minutes ?? 10}
                onChange={(e) =>
                  setEditing({ ...editing, time_limit_minutes: e.target.value })
                }
              />
            </label>
          </div>
          {editing.questions.map((q, index) => (
            <fieldset className="learning-question-editor" key={index}>
              <legend>Question {index + 1}</legend>
              <label>
                Question
                <textarea
                  required
                  value={q.text}
                  onChange={(e) =>
                    updateQuestion(index, { text: e.target.value })
                  }
                />
              </label>
              <label>
                Explanation
                <textarea
                  value={q.explanation ?? ""}
                  onChange={(e) =>
                    updateQuestion(index, { explanation: e.target.value })
                  }
                />
              </label>
              <label>
                Points
                <input
                  required
                  type="number"
                  min="1"
                  max="1000"
                  value={q.points}
                  onChange={(e) =>
                    updateQuestion(index, { points: e.target.value })
                  }
                />
              </label>
              {q.options.map((o, i) => (
                <div className="learning-answer-edit" key={i}>
                  <label className="sp-check">
                    <input
                      type="radio"
                      name={`correct-${index}`}
                      checked={o.is_correct}
                      onChange={() =>
                        updateQuestion(index, {
                          options: q.options.map((v, k) => ({
                            ...v,
                            is_correct: k === i,
                          })),
                        })
                      }
                    />
                    Correct option {i + 1}
                  </label>
                  <label>
                    Option {i + 1}
                    <input
                      required
                      value={o.text}
                      onChange={(e) =>
                        updateQuestion(index, {
                          options: q.options.map((v, k) =>
                            k === i ? { ...v, text: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </label>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-outline"
                onClick={() =>
                  setEditing({
                    ...editing,
                    questions: editing.questions.filter((_, i) => i !== index),
                  })
                }
              >
                Remove question
              </button>
            </fieldset>
          ))}
          <button
            type="button"
            className="btn btn-outline"
            disabled={!editing.skill_id || editing.questions.length >= 100}
            onClick={() =>
              setEditing({
                ...editing,
                questions: [...editing.questions, question(editing.skill_id)],
              })
            }
          >
            Add question
          </button>
          <label>
            Publishing status
            <select
              value={editing.status}
              onChange={(e) =>
                setEditing({ ...editing, status: e.target.value })
              }
            >
              {["draft", "published", "archived"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <p>
            Publishing an AI draft confirms that you reviewed its questions and
            correct answers.
          </p>
          <div className="sp-actions">
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Save assessment"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setEditing(null)}
            >
              Close editor
            </button>
          </div>
        </form>
      )}
      <ResourceState
        resource={resource}
        empty={resource.data && !resource.data.data.length}
      >
        <div className="learning-card-grid">
          {resource.data?.data.map((row) => (
            <section className="sp-panel" key={row.id}>
              <StatusPill value={row.status} />
              <h2>{row.title}</h2>
              <p>
                {row.skill?.name} · {row.questions_count} questions
              </p>
              <p>
                {row.source === "ai"
                  ? "AI-assisted draft"
                  : "Instructor-authored"}
              </p>
              <button className="btn btn-outline" onClick={() => open(row)}>
                Review questions
              </button>
            </section>
          ))}
        </div>
        <Pagination data={resource.data} page={page} setPage={setPage} />
      </ResourceState>
    </>
  );
}
