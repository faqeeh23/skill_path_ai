import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Confirm, Header, Notice } from "../../components/ui/SharedUi";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState, StatusPill } from "../learning/components/FeatureUi";
import QuizGeneration from "../learning/components/QuizGeneration";
import { InstructorFilters, InstructorPagination } from "./InstructorUi";
import { useInstructorList } from "./useInstructorList";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";

const filters = [["", "All statuses"], ["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]];
const fresh = { title: "", skill_id: "", status: "draft", passing_score: 70, time_limit_minutes: 10, questions: [] };

function newQuestion(skill) {
  return {
    localId: crypto.randomUUID(),
    skill_id: skill,
    text: "",
    explanation: "",
    points: 1,
    options: Array.from({ length: 3 }, (_, index) => ({ text: "", is_correct: index === 0 })),
  };
}

function AssessmentEditor({ assessment, onClose, onSaved }) {
  const [editing, setEditing] = useState(assessment);
  const [busy, setBusy] = useState(false);
  const [archive, setArchive] = useState(false);
  const [error, setError] = useState("");
  const locked = editing.status !== "draft" || editing.submissions_count > 0;
  const skills = useResource(locked || editing.path_id ? null : "/api/instructor/skills");
  const heading = useRef(null);

  useEffect(() => { heading.current?.focus(); }, []);

  function update(field, value) {
    setEditing((current) => ({ ...current, [field]: value }));
  }

  function editQuestion(index, changes) {
    setEditing((current) => ({ ...current, questions: current.questions.map((question, i) => i === index ? { ...question, ...changes } : question) }));
  }

  async function save(status) {
    if (busy || (locked && status !== "archived")) return;
    setBusy(true);
    setError("");
    try {
      await getCsrfCookie();
      const payload = status === "archived" ? { status } : {
        title: editing.title,
        skill_id: editing.skill_id,
        path_id: editing.path_id ?? null,
        source_lesson_id: editing.source_lesson_id ?? null,
        status,
        passing_score: Number(editing.passing_score),
        time_limit_minutes: editing.time_limit_minutes || null,
        max_attempts: editing.max_attempts || null,
        questions: editing.questions.map((question) => ({
          skill_id: question.skill_id,
          text: question.text,
          explanation: question.explanation,
          points: Number(question.points),
          options: question.options.map((option) => ({ text: option.text, is_correct: Boolean(option.is_correct) })),
        })),
      };
      await (editing.id ? api.put(`/api/instructor/quizzes/${editing.id}`, payload) : api.post("/api/instructor/quizzes", payload));
      onSaved(status);
    } catch (failure) {
      setError(Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ?? failure.response?.data?.message ?? "Unable to save the assessment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="sp-panel sp-form instructor-quiz-editor" onSubmit={(event) => {
        event.preventDefault();
        void save(event.nativeEvent.submitter?.value || "draft");
      }}>
        <div className="instructor-publish-heading">
          <h2 ref={heading} tabIndex={-1}>{editing.id ? "Review assessment" : "Write an assessment"}</h2>
          <StatusPill value={editing.status} />
        </div>
        {locked && <p>Questions are locked after publication, archiving, or the first learner attempt.</p>}
        <fieldset className="instructor-quiz-fields sp-form" disabled={locked || busy}>
          <label>Title<input required maxLength={255} value={editing.title} onChange={(event) => update("title", event.target.value)} /></label>
          <div className="sp-form-grid">
            {!editing.path_id && !locked && <label>Skill<select required value={editing.skill_id ?? ""} onChange={(event) => {
              const skill = event.target.value;
              setEditing((current) => ({ ...current, skill_id: skill, questions: current.questions.map((question) => ({ ...question, skill_id: skill })) }));
            }}>
              <option value="">{skills.loading ? "Loading skills…" : "Choose a skill"}</option>
              {skills.data?.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
            </select></label>}
            <label>Time limit (minutes)<input type="number" min="1" max="1440" value={editing.time_limit_minutes ?? ""} onChange={(event) => update("time_limit_minutes", event.target.value)} /></label>
            <label>Passing score (%)<input required type="number" min="0" max="100" value={editing.passing_score} onChange={(event) => update("passing_score", event.target.value)} /></label>
            <label>Maximum attempts<input type="number" min="1" max="100" placeholder="Unlimited" value={editing.max_attempts ?? ""} onChange={(event) => update("max_attempts", event.target.value)} /></label>
          </div>
          {skills.error && <Notice error>{skills.error}</Notice>}
          <h3>Questions <span>{editing.questions.length}</span></h3>
          {editing.questions.map((question, index) => (
            <fieldset className="learning-question-editor" key={question.id ?? question.localId}>
              <legend>Question {index + 1}</legend>
              <label>Question text<textarea required rows={2} maxLength={4000} value={question.text} onChange={(event) => editQuestion(index, { text: event.target.value })} /></label>
              <div className="instructor-answers" role="group" aria-label="Answer choices">
                {question.options.map((option, optionIndex) => (
                  <div className="instructor-answer" key={optionIndex}>
                    <label className="sp-check">
                      <input type="radio" name={`correct-${index}`} checked={Boolean(option.is_correct)} onChange={() => editQuestion(index, {
                        options: question.options.map((item, i) => ({ ...item, is_correct: i === optionIndex })),
                      })} />
                      Correct
                    </label>
                    <label>Answer {optionIndex + 1}<input required maxLength={2000} value={option.text} onChange={(event) => editQuestion(index, {
                      options: question.options.map((item, i) => i === optionIndex ? { ...item, text: event.target.value } : item),
                    })} /></label>
                  </div>
                ))}
              </div>
              <div className="sp-form-grid">
                <label>Explanation<textarea rows={2} maxLength={4000} value={question.explanation ?? ""} onChange={(event) => editQuestion(index, { explanation: event.target.value })} /></label>
                <label>Points<input required type="number" min="1" max="1000" value={question.points} onChange={(event) => editQuestion(index, { points: event.target.value })} /></label>
              </div>
              {!locked && <button type="button" className="btn btn-outline" onClick={() => update("questions", editing.questions.filter((_, i) => i !== index))}>Remove question</button>}
            </fieldset>
          ))}
          {!locked && !editing.path_id && <button type="button" className="btn btn-outline" disabled={!editing.skill_id || editing.questions.length >= 100} onClick={() => update("questions", [...editing.questions, newQuestion(editing.skill_id)])}>Add question</button>}
          {!locked && !editing.skill_id && !editing.path_id && <p>Choose a skill before adding questions.</p>}
        </fieldset>
        {editing.source === "ai" && !locked && <p>Review the questions and correct answers before publishing.</p>}
        {!archive && error && <Notice error>{error}</Notice>}
        <div className="sp-actions instructor-editor-footer">
          {!locked && <button className="btn btn-outline" value="draft" disabled={busy}>{busy ? "Saving…" : "Save draft"}</button>}
          {!locked && <button className="btn btn-primary" value="published" disabled={busy || editing.questions.length === 0}>Publish assessment</button>}
          <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Back to assessments</button>
          {editing.id && editing.status !== "archived" && <button type="button" className="btn btn-outline instructor-archive" disabled={busy} onClick={() => { setError(""); setArchive(true); }}>Archive</button>}
        </div>
      </form>
      {archive && <Confirm title="Archive this assessment?" label="Archive assessment" busy={busy} onCancel={() => setArchive(false)} onConfirm={() => save("archived")}>
        <p>Learners will no longer be able to start this assessment.</p>
        {error && <Notice error>{error}</Notice>}
      </Confirm>}
    </>
  );
}

export default function InstructorQuizzes() {
  const list = useInstructorList("quizzes");
  const [notice, setNotice] = useState(null);
  const editId = list.params.get("edit") ?? "";
  const id = /^\d+$/.test(editId) ? editId : null;
  const creating = list.params.has("new");
  const editing = Boolean(id || creating);
  const resource = useResource(editing ? null : list.url, 15000);
  const generating = list.params.has("generate");
  const selectedSkill = list.params.get("skill") ?? "";

  function toggleGeneration() {
    list.setParams((current) => {
      const next = new URLSearchParams(current);
      if (generating) {
        next.delete("generate");
        next.delete("skill");
      } else next.set("generate", "1");
      return next;
    });
  }

  function close() {
    list.setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("edit");
      next.delete("new");
      return next;
    });
  }

  function editLink(row) {
    const next = new URLSearchParams(list.params);
    if (row) next.set("edit", row.id);
    else next.set("new", "1");
    return `?${next}`;
  }

  function saved(status) {
    close();
    resource.refresh();
    setNotice({ message: status === "published" ? "Assessment published." : status === "archived" ? "Assessment archived." : "Draft saved." });
  }

  return (
    <>
      <Header title="Assessments" action={!editing && <div className="sp-actions">
        <button type="button" className="btn btn-outline" aria-expanded={generating} aria-controls="instructor-assessment-generation" onClick={toggleGeneration}>
          {generating ? "Close generator" : "Generate questions"}
        </button>
        <Link className="btn btn-primary" to={editLink()} onClick={() => setNotice(null)}>Write assessment</Link>
      </div>}>
        Write questions, review generated drafts, and publish assessments.
      </Header>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {editing ? (
        creating
          ? <AssessmentEditor key="new" assessment={fresh} onClose={close} onSaved={saved} />
          : <LoadAssessmentEditor key={id} id={id} onClose={close} onSaved={saved} />
      ) : <>
        <div id="instructor-assessment-generation">
          {generating && <QuizGeneration
            key={selectedSkill}
            skillsUrl="/api/instructor/quizzes/generation-skills"
            initialSkill={selectedSkill}
            emptyMessage={<p>Go to <Link to="/instructor/lessons?filter=ready">Lessons</Link> and save a lesson with a transcript for admin approval.</p>}
            onQueued={resource.refresh}
          />}
        </div>
        <InstructorFilters list={list} searchLabel="Search assessment titles" options={filters} />
        <ResourceState resource={resource}>
          <section className="instructor-list" aria-label="Your assessments">
            <div className="instructor-list-heading"><h2>Your assessments</h2><span>{resource.data?.total ?? 0} results</span></div>
            {resource.data?.data.map((row) => (
              <article className="instructor-row instructor-record-row" key={row.id}>
                <div>
                  <h3>{row.title}</h3>
                  <div className="instructor-meta">
                    <span>{row.skill?.name ?? "Learning path"}</span><span>{row.questions_count} questions</span>
                    {row.source === "ai" && <span>AI-generated</span>}
                  </div>
                </div>
                <div className="instructor-meta"><StatusPill value={row.status} /></div>
                <Link className="btn btn-outline" to={editLink(row)} onClick={() => setNotice(null)}>
                  {row.status === "draft" ? "Review draft" : "View assessment"}
                </Link>
              </article>
            ))}
            {resource.data?.data.length === 0 && <div className="instructor-empty">
              <h3>{list.search || list.filter ? "No matching assessments" : "No assessments yet"}</h3>
              <p>{list.search || list.filter ? "Try another search or filter." : "Write an assessment or generate a draft from a published lesson."}</p>
            </div>}
          </section>
          <InstructorPagination data={resource.data} page={list.page} setPage={list.setPage} />
        </ResourceState>
      </>}
    </>
  );
}

function LoadAssessmentEditor({ id, onClose, onSaved }) {
  const resource = useResource(`/api/instructor/quizzes/${id}`);
  return <>
    {(resource.loading || resource.error) && <button type="button" className="btn btn-outline" onClick={onClose}>Back to assessments</button>}
    <ResourceState resource={resource}>
      {resource.data && <AssessmentEditor assessment={resource.data} onClose={onClose} onSaved={onSaved} />}
    </ResourceState>
  </>;
}
