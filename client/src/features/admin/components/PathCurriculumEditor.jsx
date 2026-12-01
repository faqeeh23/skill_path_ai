import { useState } from "react";

const scores = [
  ["importance_score", "Importance"],
  ["target_mastery", "Target mastery"],
];
const emptyChoices = [];
const assignmentLimit = 300;

function groupStages(assigned) {
  const stages = [];
  for (const skill of assigned) {
    const title = skill.stage ?? "";
    const previous = stages.at(-1);
    if (previous?.title === title) previous.skills.push(skill);
    else stages.push({ title, skills: [skill] });
  }
  return stages;
}

export default function PathCurriculumEditor({ assigned, choices = emptyChoices, onChange, disabled }) {
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState("");
  const names = new Map(choices.map(({ id, name }) => [String(id), name]));
  const assignedIds = new Set(assigned.map(({ id }) => String(id)));
  const query = search.trim().toLowerCase();
  const matches = choices.filter(({ id, name }) => !assignedIds.has(String(id)) && name.toLowerCase().includes(query));
  const selected = matches.find(({ id }) => String(id) === selection);
  const requiredCount = assigned.filter(({ is_required }) => is_required !== false).length;

  function updateSkill(id, field, value) {
    onChange(assigned.map((skill) => skill.id === id ? { ...skill, [field]: value } : skill));
  }

  function addSkill() {
    if (!selected) return;
    onChange([...assigned, {
      id: selected.id, name: selected.name, stage: null, is_required: true,
      importance_score: "0.50", target_mastery: "0.80",
    }]);
    setSelection("");
    setSearch("");
  }

  function renderSkills(skills) {
    return skills.map((skill) => {
      const name = names.get(String(skill.id)) ?? skill.name ?? `Skill #${skill.id}`;
      return <div className="admin-assignments" key={skill.id}>
        <div>
          <strong>{name}</strong>
          <label className="sp-check"><input type="checkbox" checked={skill.is_required ?? true} aria-label={`Require ${name}`}
            onChange={(event) => updateSkill(skill.id, "is_required", event.target.checked)} /> Required</label>
        </div>
        {scores.map(([field, label]) => <label key={field}>{label}
          <input type="number" min="0" max="1" step="0.0001" required value={skill[field]}
            aria-label={`${label} for ${name}`}
            onChange={(event) => updateSkill(skill.id, field, event.target.value)} />
        </label>)}
        <button type="button" className="btn btn-outline" aria-label={`Remove ${name}`}
          onClick={() => onChange(assigned.filter(({ id }) => id !== skill.id))}>Remove</button>
      </div>;
    });
  }

  return <fieldset className="icon-picker" disabled={disabled}>
    <legend>Assigned skills</legend>
    <p>{assigned.length} assigned · {requiredCount} required</p>
    {groupStages(assigned).map(({ title, skills }) => title
      ? <details className="admin-curriculum-stage" key={skills[0].id}>
        <summary>{title} · {skills.length} {skills.length === 1 ? "skill" : "skills"}</summary>
        {renderSkills(skills)}
      </details>
      : <div key={skills[0].id}>{renderSkills(skills)}</div>)}
    <div className="admin-assignments">
      <label>Find a skill <input type="search" value={search} onChange={(event) => {
        setSearch(event.target.value);
        setSelection("");
      }} /></label>
      <label>Skill <select value={selected ? selection : ""} onChange={(event) => setSelection(event.target.value)}>
        <option value="">{matches.length ? "Choose skill" : "No matching skills"}</option>
        {matches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <button type="button" className="btn btn-outline" disabled={!selected || assigned.length >= assignmentLimit}
        onClick={addSkill}>Assign skill</button>
    </div>
  </fieldset>;
}
