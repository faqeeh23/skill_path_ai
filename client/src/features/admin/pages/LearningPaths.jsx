import { useState } from "react";
import { faRoute } from "@fortawesome/free-solid-svg-icons";
import { Link, useSearchParams } from "react-router";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import RecordManager from "../components/RecordManager";

const fields = [
  { name: "title", label: "Title", required: true, maxLength: 255 },
  { name: "career_goal_id", label: "Career goal", resource: "career-goals", required: true },
  { name: "description", label: "Description", type: "textarea", maxLength: 10000 },
  { name: "thumbnail_url", label: "Cloudinary thumbnail URL", type: "url", maxLength: 255 },
  { name: "project_guide_lesson_id", label: "Project guide lesson", resource: "lessons" },
  { name: "is_active", label: "Active and available to learners", type: "checkbox", initial: true },
  { name: "assignments", resource: "skills", type: "hidden" },
];

function PathTechnology({ skills }) {
  return <div className="sp-actions">{skills.map((skill) =>
    <span key={skill.id}><TechnologyMark technology={skill.name} name={skill.name} iconUrl={skill.icon_url} size="sm" /> {skill.name}</span>,
  )}</div>;
}

export default function LearningPaths() {
  const [active, setActive] = useState("");
  const [params, setParams] = useSearchParams();
  const goalId = params.get("career_goal_id");
  return <RecordManager resource="paths" title="Learning paths" noun="learning path" icon={faRoute}
    description="Assign career goals and skills, track enrollments, and archive learning paths."
    columns={["Path", "Career goal", "Assigned skills", "Enrollments", "Status"]}
    fields={fields}
    filters={{ is_active: active || undefined, career_goal_id: goalId || undefined }}
    filterControls={(resetPage) => <><label>Status <select value={active} onChange={(event) => {
      setActive(event.target.value);
      resetPage();
    }}><option value="">All statuses</option><option value="1">Active</option><option value="0">Archived</option></select></label>
      {goalId && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>Show all career goals</button>}</>}
    prepare={(record) => ({
      ...record,
      assigned: record.skills?.map((skill) => ({ id: skill.id, ...skill.pivot })) ?? [],
    })}
    toPayload={(data, values) => ({
      ...data,
      skills: values.assigned.map(({ id, importance_score, target_mastery }) => ({ id, importance_score, target_mastery })),
    })}
    extra={({ values, change, busy, options }) => <fieldset className="icon-picker" disabled={busy || !options}>
      <legend>Assigned skills</legend>
      <p>Active paths need at least one skill. Enter importance and target mastery as values between 0 and 1.</p>
      {values.assigned.map((skill, index) => <div className="admin-assignments" key={index}>
        <label>Skill <select required value={skill.id} onChange={(event) =>
          change("assigned", values.assigned.map((item, position) => position === index ? { ...item, id: event.target.value } : item))}>
          <option value="">Choose skill</option>
          {options?.assignments.filter(({ id }) => String(id) === String(skill.id) || !values.assigned.some((item) => String(item.id) === String(id)))
            .map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        {[["importance_score", "Importance"], ["target_mastery", "Target mastery"]].map(([field, label]) => <label key={field}>{label}
          <input type="number" min="0" max="1" step="0.0001" required value={skill[field]} onChange={(event) =>
            change("assigned", values.assigned.map((item, position) => position === index ? { ...item, [field]: event.target.value } : item))} />
        </label>)}
        <button type="button" className="btn btn-outline" onClick={() => change("assigned", values.assigned.filter((_, position) => position !== index))}>Remove skill</button>
      </div>)}
      <button type="button" className="btn btn-outline" disabled={values.assigned.length >= Math.min(options?.assignments.length ?? 0, 100)}
        onClick={() => change("assigned", [...values.assigned, { id: "", importance_score: "0.50", target_mastery: "0.80" }])}>Assign skill</button>
    </fieldset>}
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.career_goal?.name}</td><td><PathTechnology skills={row.skills} /></td>
      <td>{row.enrollments_count}</td><td>{row.is_active ? "Active" : "Archived"}</td></>}
    details={(record) => <>
      {record.thumbnail_url && /^https:\/\/res\.cloudinary\.com\//i.test(record.thumbnail_url)
        && <img className="admin-path-thumbnail" src={record.thumbnail_url} alt="" width="240" loading="lazy" />}
      <p>{record.description || "No description."}</p>
      <p>Career goal · {record.career_goal?.name}</p>
      <p>{record.enrollments_count} enrollments · {record.completed_curricula_count} with every assigned lesson completed</p>
      <Link to={`/admin/enrollments?path_id=${record.id}`}>View enrollments</Link>
      {record.project_guide_lesson && <p>Project guide · {record.project_guide_lesson.title}</p>}
      <PathTechnology skills={record.skills} />
      <ul>{record.skills.map((skill) => <li key={skill.id}>{skill.name} · Importance {skill.pivot.importance_score} · Target mastery {skill.pivot.target_mastery}</li>)}</ul>
    </>}
  />;
}
