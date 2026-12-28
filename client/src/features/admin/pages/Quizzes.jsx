import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { faClipboardCheck } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Header, Icon } from "../../../components/ui/SharedUi";
import AdminTable from "../components/AdminTable";
import { AdminStatus } from "../components/AdminData";
import RecordManager from "../components/RecordManager";
import SkillAssessmentCards from "../components/SkillAssessmentCards";
import QuizGeneration from "../../learning/components/QuizGeneration";
import { adminError, saveAdmin } from "../services/adminService";

const fields = [
  { name: "title", label: "Title", required: true, maxLength: 255 },
  { name: "path_id", label: "Learning path", resource: "paths" },
  { name: "skill_id", label: "Skill", resource: "skills" },
  { name: "source_lesson_id", label: "Source lesson", resource: "lessons" },
  { name: "passing_score", label: "Passing score (%)", type: "number", min: 0, initial: 70, required: true },
  { name: "time_limit_minutes", label: "Time limit (minutes)", type: "number", min: 1 },
  { name: "max_attempts", label: "Maximum attempts", type: "number", min: 1 },
  { name: "status", label: "Publishing status", choices: [["draft", "Draft"], ["published", "Published"]], initial: "draft", required: true },
];

const placementFields = fields.filter(({ name }) => !["path_id", "skill_id", "source_lesson_id"].includes(name));

const newQuestion = () => ({ skill_id: "", text: "", explanation: "", points: 1, correct: 0, options: [{ text: "" }, { text: "" }] });

function QuestionEditor({ values, change, busy, options, placementSkills }) {
  const { questions } = values;
  const selectedPath = options?.path_id?.find((path) => String(path.id) === String(values.path_id));
  const skills = placementSkills ?? selectedPath?.skills?.filter((skill) => skill.pivot?.is_required)
    ?? options?.skill_id?.filter((skill) => String(skill.id) === String(values.skill_id)) ?? [];

  function update(index, changes) {
    change("questions", questions.map((item, position) => position === index ? { ...item, ...changes } : item));
  }

  return <fieldset className="admin-editor-group" disabled={busy || !options}>
    <legend>Questions</legend>
    <p>{skills.length ? "Each question has one correct answer." : "Select a skill or learning path to start adding questions."}</p>
    {questions.map((question, index) => <fieldset className="admin-editor-group admin-question" key={index}>
      <legend>Question {index + 1}</legend>
      <label>Question <textarea required maxLength={4000} value={question.text} onChange={(event) => update(index, { text: event.target.value })} /></label>
      <label>Skill <select value={question.skill_id} required onChange={(event) => update(index, { skill_id: event.target.value })}>
        <option value="">Choose skill</option>
        {skills.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Points <input type="number" value={question.points} min="1" max="1000" required onChange={(event) => update(index, { points: event.target.value })} /></label>
      <label>Explanation <textarea maxLength={4000} value={question.explanation ?? ""} onChange={(event) => update(index, { explanation: event.target.value })} /></label>
      {question.options.map((option, position) => <div className="admin-assignments" key={position}>
        <label>Option {position + 1} <input required maxLength={2000} value={option.text} onChange={(event) =>
          update(index, { options: question.options.map((item, slot) => slot === position ? { text: event.target.value } : item) })} /></label>
        <label className="sp-check"><input type="radio" name={`correct-${index}`} checked={question.correct === position} onChange={() => update(index, { correct: position })} /> Correct answer {position + 1}</label>
        {question.options.length > 2 && <button className="btn btn-outline" type="button" onClick={() => update(index, {
          options: question.options.filter((_, slot) => slot !== position),
          correct: question.correct === position ? 0 : question.correct - Number(question.correct > position),
        })}>Remove option</button>}
      </div>)}
      <div className="sp-actions">
        <button className="btn btn-outline" type="button" disabled={question.options.length >= 10} onClick={() => update(index, { options: [...question.options, { text: "" }] })}>Add option</button>
        <button className="btn btn-outline" type="button" onClick={() => change("questions", questions.filter((_, position) => position !== index))}>Remove question</button>
      </div>
    </fieldset>)}
    <button className="btn btn-outline" type="button" disabled={questions.length >= 100 || !skills.length} onClick={() =>
      change("questions", [...questions, { ...newQuestion(), skill_id: skills.length === 1 ? skills[0].id : "" }])}>Add question</button>
  </fieldset>;
}

function QuizDetails({ record, onArchive, onEdit }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function archive() {
    setBusy(true);
    setError("");
    try {
      await saveAdmin("quizzes", record.id, { status: "archived" });
      onArchive();
    } catch (failure) {
      setError(adminError(failure, "Unable to archive the assessment."));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <p>{record.path?.title ?? record.skill?.name} · {record.status} · {record.source}</p>
    <p>{record.questions.length} questions · Passing score {record.passing_score}% · {record.completed_count} submitted of {record.submissions_count} started attempts</p>
    {record.source_lesson && <p>Source lesson · {record.source_lesson.title}</p>}
    <details><summary>View questions and answers</summary><ol>{record.questions.map((question) =>
      <li key={question.id}>{question.text} · {question.points} points <ul>{question.options.map((option) =>
        <li key={option.id}>{option.text}{option.is_correct && " (correct)"}</li>)}</ul></li>,
    )}</ol></details>
    <div className="sp-actions">
      {onEdit && <button type="button" className="btn btn-primary" onClick={onEdit}>Edit and publish</button>}
      {record.status !== "archived" && <button type="button" className="btn btn-outline" onClick={() => setConfirm(true)}>Archive assessment</button>}
    </div>
    {confirm && <Confirm title={`Archive ${record.title}?`} label="Archive" busy={busy} onConfirm={archive} onCancel={() => setConfirm(false)}>
      <p>Existing submission history will be preserved.</p>
      {error && <p className="sp-notice error" role="alert">{error}</p>}
    </Confirm>}
    <AdminTable resource={`quizzes/${record.id}/submissions`} title="Assessment attempts" columns={["Learner", "Started", "Submitted", "Score"]}
      renderRow={(attempt) => <tr key={attempt.id}><th scope="row">{attempt.enrollment?.user?.name}</th>
        <td>{new Date(attempt.started_at).toLocaleString()}</td><td>{attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : "In progress"}</td>
        <td>{attempt.score_percent === null ? "—" : `${attempt.score_percent}%`}</td></tr>} />
  </>;
}

export function AssessmentLibrary({ placement, revision, onChanged }) {
  const [status, setStatus] = useState("");
  return <RecordManager headingAs="h2" resource="quizzes" title={placement ? "Assessments for this path" : "Assessment library"} noun="assessment" icon={faClipboardCheck}
    description={placement ? "Add a manual assessment, review drafts, or view learner attempts." : "Write and publish assessments, and review learner attempts."}
    revision={revision} onChanged={onChanged} createDefaults={placement ? { path_id: placement.pathId, title: `${placement.title.slice(0, 245)} placement` } : undefined}
    fields={placement ? placementFields : fields} columns={["Assessment", "Assigned to", "Status", "Questions", "Attempts"]}
    filters={{ status: status || undefined, path_id: placement?.pathId }}
    filterControls={(resetPage) => <label>Status <select value={status} onChange={(event) => {
      setStatus(event.target.value);
      resetPage();
    }}><option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>}
    canEdit={(record) => record.status === "draft" && !record.submissions_count && (!placement || Number(record.path_id) === placement.pathId)}
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.path?.title ?? row.skill?.name}</td>
      <td><AdminStatus value={row.status} /></td><td>{row.questions_count}</td><td>{row.submissions_count}</td></>}
    prepare={(record) => ({ ...record, questions: record.questions?.map((question) => ({
      ...question, correct: question.options.findIndex((option) => option.is_correct),
    })) ?? [] })}
    extra={(props) => <QuestionEditor {...props} placementSkills={placement?.skills} />}
    toPayload={(data, { questions }) => ({ ...data, ...(placement && { path_id: placement.pathId }), questions: questions.map(({ skill_id, points, text, explanation, options, correct }) => ({
      skill_id, points, text, explanation, options: options.map((option, index) => ({ text: option.text, is_correct: index === correct })),
    })) })}
    details={(record, onArchive, onEdit) => placement && Number(record.path_id) !== placement.pathId
      ? <p>This assessment belongs to a different learning path.</p>
      : <QuizDetails record={record} onArchive={onArchive} onEdit={onEdit} />}
  />;
}

export default function Quizzes() {
  const [params] = useSearchParams();
  const edit = params.get("edit");
  const library = params.get("view") === "library" || Boolean(edit);
  const generating = params.get("view") === "generate" && !edit;
  return <>
    <Header title={<><Icon icon={faClipboardCheck} /> Assessments</>} action={
      <Link className="btn btn-primary" to={generating ? "?view=skills" : "?view=generate"}>
        {generating ? "Close generator" : "Generate questions"}
      </Link>
    }>Create skill assessments and manage published assessments and learner attempts.</Header>
    <nav className="assessment-workspace-tabs" aria-label="Assessment views">
      <Link to="?view=skills" aria-current={!library && !generating ? "page" : undefined}>By skill</Link>
      <Link to="?view=library" aria-current={library ? "page" : undefined}>Assessment library</Link>
      <Link to="/admin/placement-assessments">Placement assessments</Link>
    </nav>
    {generating ? <QuizGeneration base="/api/admin" skillsUrl="/api/admin/quizzes/generation-skills"
      initialSkill={params.get("skill") ?? ""}
      emptyMessage={<p>No skills are ready. Publish a lesson with a transcript, or review existing drafts in the <Link to="?view=library">assessment library</Link>.</p>} />
      : library ? <AssessmentLibrary key={edit ?? "library"} /> : <SkillAssessmentCards />}
  </>;
}
