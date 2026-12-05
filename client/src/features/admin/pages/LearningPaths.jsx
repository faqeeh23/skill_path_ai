import { useEffect, useState } from "react";
import { faRoute } from "@fortawesome/free-solid-svg-icons";
import { Link, useSearchParams } from "react-router";
import PathTechnologyMarks from "../../../components/ui/PathTechnologyMarks";
import { listCareerGoals } from "../../services/careerGoalService";
import PathCurriculumEditor from "../components/PathCurriculumEditor";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";

const fields = [
  {
    name: "career_goal_id", label: "Career goal", resource: "career-goals", required: true,
    onChange: changeCareerGoal,
    readOnly: ({ record }) => Boolean(record.id && record.template_slug),
  },
  {
    name: "templates", resource: "path-templates", type: "hidden", createOnly: true,
    render: ({ values, update, options, busy }) => (
      <PathTemplatePicker goalId={values.career_goal_id} selectedId={values.template_slug}
        templates={options?.templates} update={update} busy={busy} />
    ),
  },
  { name: "title", label: "Title", required: true, maxLength: 255 },
  { name: "description", label: "Description", type: "textarea", maxLength: 10000 },
  { name: "thumbnail_url", label: "Cloudinary thumbnail URL", type: "url", maxLength: 255 },
  { name: "project_guide_lesson_id", label: "Project guide lesson", resource: "lessons" },
  { name: "is_active", label: "Active and available to learners", type: "checkbox", initial: true },
  { name: "assignments", resource: "skill-options", filters: { assignable: 1 }, type: "hidden" },
];

function changeCareerGoal(goalId, { record, values, update }) {
  update(!record.id && values.template_slug
    ? { career_goal_id: goalId, template_slug: "", template_version: null, assigned: [] }
    : { career_goal_id: goalId });
}

function PathTemplatePicker({ goalId, selectedId, templates, update, busy }) {
  const choices = templates?.filter(({ career_goal_id }) =>
    career_goal_id !== null && String(career_goal_id) === String(goalId),
  ) ?? [];
  const unavailable = Boolean(templates?.length) && templates.every(({ available }) => !available);

  function choose(event) {
    const template = choices.find(({ id }) => id === event.target.value);
    if (!template) {
      update({ template_slug: "", template_version: null });
      return;
    }
    update({
      template_slug: template.id,
      template_version: template.version,
      title: template.title,
      description: template.description,
      is_active: false,
      assigned: template.skills,
    });
  }

  return <>
    <label>Learning path template <select value={selectedId ?? ""} onChange={choose}
      disabled={busy || !goalId || !choices.some(({ available }) => available)}>
      <option value="">Custom path</option>
      {choices.map(({ id, title, available }) => <option key={id} value={id} disabled={!available}>{title}</option>)}
    </select></label>
    {unavailable && <p>The template catalog needs to be imported before templates can be selected.</p>}
  </>;
}

export default function LearningPaths() {
  const [active, setActive] = useState("");
  const [goalOptions, setGoalOptions] = useState(null);
  const [params, setParams] = useSearchParams();
  const goalId = params.get("career_goal_id") ?? "";
  const skillId = params.get("skill_id") ?? "";

  useEffect(() => {
    const controller = new AbortController();
    listCareerGoals(controller.signal)
      .then((goals) => { if (!controller.signal.aborted) setGoalOptions({ goals }); })
      .catch(() => { if (!controller.signal.aborted) setGoalOptions({ error: true }); });
    return () => controller.abort();
  }, []);

  function changeFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  }

  const goals = goalOptions?.goals ?? [];
  const selectedGoal = goals.some(({ id }) => String(id) === goalId);

  return <RecordManager resource="paths" title="Learning paths" noun="learning path" icon={faRoute}
    headingAs="h2" createDefaults={goalId ? { career_goal_id: goalId } : undefined}
    description="Choose a career goal, then build the curriculum from a template or assign skills directly."
    columns={["Path", "Career goal", "Skills", "Enrollments", "Status"]}
    fields={fields}
    filters={{ is_active: active || undefined, career_goal_id: goalId || undefined, skill_id: skillId || undefined }}
    filterControls={(resetPage) => <>
      <label>Career goal <select value={goalId} disabled={!goalOptions || Boolean(goalOptions.error)}
        onChange={(event) => {
          changeFilter("career_goal_id", event.target.value);
          resetPage();
        }}>
        <option value="">All career goals</option>
        {goalId && !selectedGoal && <option value={goalId}>Selected goal</option>}
        {goals.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Status <select value={active} onChange={(event) => {
        setActive(event.target.value);
        resetPage();
      }}><option value="">All statuses</option><option value="1">Active</option><option value="0">Inactive</option></select></label>
      {goalOptions?.error && <p role="status">Career goal options are unavailable.
        {goalId && <> <button type="button" className="btn btn-outline"
          onClick={() => { changeFilter("career_goal_id", ""); resetPage(); }}>Clear goal filter</button></>}
      </p>}
      {skillId && <button type="button" className="btn btn-outline" onClick={() => { changeFilter("skill_id", ""); resetPage(); }}>Clear skill filter</button>}
    </>}
    prepare={(record) => ({
      ...record,
      assigned: record.skills?.map(({ id, name, pivot }) => ({
        id, name, importance_score: pivot.importance_score, target_mastery: pivot.target_mastery,
        stage: pivot.stage, is_required: pivot.is_required,
      })) ?? [],
    })}
    toPayload={(data, values) => ({
      ...data,
      ...(!values.id && values.template_slug && {
        template_slug: values.template_slug,
        template_version: values.template_version,
      }),
      skills: values.assigned.map(({ id, importance_score, target_mastery, stage, is_required }) =>
        ({ id, importance_score, target_mastery, stage, is_required })),
    })}
    extra={({ values, change, busy, options }) => <PathCurriculumEditor assigned={values.assigned}
      onChange={(assigned) => change("assigned", assigned)} choices={options?.assignments} disabled={busy || !options} />}
    cells={(row) => <><th scope="row"><span className="admin-path-name">
      <PathTechnologyMarks path={row} size="xs" /><span>{row.title}</span>
    </span></th><td>{row.career_goal?.name}</td><td>{row.skills.length}</td>
      <td>{row.enrollments_count}</td><td><AdminStatus value={row.is_active ? "active" : "inactive"} /></td></>}
    details={(record) => <>
      <PathTechnologyMarks path={record} size="sm" />
      {record.thumbnail_url && /^https:\/\/res\.cloudinary\.com\//i.test(record.thumbnail_url)
        && <img className="admin-path-thumbnail" src={record.thumbnail_url} alt="" width="240" loading="lazy" />}
      <p>{record.description || "No description."}</p>
      <Link to="/admin/curriculum/readiness">Review required outcome coverage and responsible instructors</Link>
      {record.career_goal && <p>Career goal · {record.career_goal.name}</p>}
      <p>{record.enrollments_count} enrollments · {record.completed_curricula_count} with every assigned lesson completed</p>
      <Link to={`/admin/enrollments?path_id=${record.id}`}>View enrollments</Link>
      {record.project_guide_lesson && <p>Project guide · {record.project_guide_lesson.title}</p>}
      <details className="admin-curriculum-stage">
        <summary>Assigned skills · {record.skills.length}</summary>
        <ul>{record.skills.map((skill) => <li key={skill.id}>{skill.name}
        {skill.pivot.stage && <> · {skill.pivot.stage}</>}
        {skill.pivot.is_required === false && <> · Optional</>}
        {" · Importance "}{skill.pivot.importance_score}{" · Target mastery "}{skill.pivot.target_mastery}</li>)}</ul>
      </details>
    </>}
  />;
}
