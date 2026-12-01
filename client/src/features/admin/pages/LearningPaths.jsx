import { useState } from "react";
import { faRoute } from "@fortawesome/free-solid-svg-icons";
import { Link, useSearchParams } from "react-router";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import PathCurriculumEditor from "../components/PathCurriculumEditor";
import RecordManager from "../components/RecordManager";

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

function PathTechnology({ skills }) {
  const preview = skills.slice(0, 4);
  return <div className="sp-actions">{preview.map((skill) =>
    <span key={skill.id}><TechnologyMark technology={skill.name} name={skill.name} iconUrl={skill.icon_url} size="sm" /> {skill.name}</span>,
  )}{skills.length > preview.length && <span>+{skills.length - preview.length} more</span>}</div>;
}

export default function LearningPaths() {
  const [active, setActive] = useState("");
  const [params, setParams] = useSearchParams();
  const goalId = params.get("career_goal_id");
  return <RecordManager resource="paths" title="Learning paths" noun="learning path" icon={faRoute}
    description="Assign career goals and skills, track enrollments, and control which paths are available to learners."
    columns={["Path", "Career goal", "Assigned skills", "Enrollments", "Status"]}
    fields={fields}
    filters={{ is_active: active || undefined, career_goal_id: goalId || undefined }}
    filterControls={(resetPage) => <><label>Status <select value={active} onChange={(event) => {
      setActive(event.target.value);
      resetPage();
    }}><option value="">All statuses</option><option value="1">Active</option><option value="0">Inactive</option></select></label>
      {goalId && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>Show all career goals</button>}</>}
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
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.career_goal?.name}</td><td><PathTechnology skills={row.skills} /></td>
      <td>{row.enrollments_count}</td><td>{row.is_active ? "Active" : "Inactive"}</td></>}
    details={(record) => <>
      {record.thumbnail_url && /^https:\/\/res\.cloudinary\.com\//i.test(record.thumbnail_url)
        && <img className="admin-path-thumbnail" src={record.thumbnail_url} alt="" width="240" loading="lazy" />}
      <p>{record.description || "No description."}</p>
      <p>Career goal · {record.career_goal?.name}</p>
      <p>{record.enrollments_count} enrollments · {record.completed_curricula_count} with every assigned lesson completed</p>
      <Link to={`/admin/enrollments?path_id=${record.id}`}>View enrollments</Link>
      {record.project_guide_lesson && <p>Project guide · {record.project_guide_lesson.title}</p>}
      <PathTechnology skills={record.skills} />
      <ul>{record.skills.map((skill) => <li key={skill.id}>{skill.name}
        {skill.pivot.stage && <> · {skill.pivot.stage}</>}
        {skill.pivot.is_required === false && <> · Optional</>}
        {" · Importance "}{skill.pivot.importance_score}{" · Target mastery "}{skill.pivot.target_mastery}</li>)}</ul>
    </>}
  />;
}
