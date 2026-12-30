import { useLanguage } from "../../../hooks/useLanguage";
import { useState } from "react";

const scores = [
  ["importance_score", "Importance", "الأهمية"],
  ["target_mastery", "Target mastery", "الإتقان المستهدف"],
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
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState("");
  const names = new Map(choices.map(({ id, name }) => [String(id), name]));
  const assignedIds = new Set(assigned.map(({ id }) => String(id)));
  const query = search.trim().toLowerCase();
  const matches = choices.filter(({ id, name, parent }) => !assignedIds.has(String(id))
    && (name.toLowerCase().includes(query) || parent?.name.toLowerCase().includes(query)));
  const groups = new Map();
  for (const skill of matches) {
    const group = skill.parent?.name ?? t("Other skills", "مهارات أخرى");
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(skill);
  }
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
      const name = names.get(String(skill.id)) ?? skill.name ?? `${t("Skill", "مهارة")} #${skill.id}`;
      return <div className="admin-assignments" key={skill.id}>
        <div>
          <strong>{name}</strong>
          <label className="sp-check"><input type="checkbox" checked={skill.is_required ?? true} aria-label={`${t("Required", "مطلوبة")} · ${name}`}
            onChange={(event) => updateSkill(skill.id, "is_required", event.target.checked)} /> {t("Required", "مطلوبة")}</label>
        </div>
        {scores.map(([field, label, arabic]) => <label key={field}>{t(label, arabic)}
          <input type="number" min="0" max="1" step="0.0001" required value={skill[field]}
            aria-label={t(`${label} for ${name}`, `${arabic} لمهارة ${name}`)}
            onChange={(event) => updateSkill(skill.id, field, event.target.value)} />
        </label>)}
        <button type="button" className="btn btn-outline" aria-label={`${t("Remove", "إزالة")} ${name}`}
          onClick={() => onChange(assigned.filter(({ id }) => id !== skill.id))}>{t("Remove", "إزالة")}</button>
      </div>;
    });
  }

  return <fieldset className="admin-editor-group" disabled={disabled}>
    <legend>{t("Assigned skills", "المهارات المعيّنة")}</legend>
    <p role="status">{assigned.length} {t("assigned", "معيّنة")} · {requiredCount} {t("required", "مطلوبة")}</p>
    <div className="admin-assignments">
      <label>{t("Find a skill", "ابحث عن مهارة")} <input type="search" value={search} onChange={(event) => {
        setSearch(event.target.value);
        setSelection("");
      }} /></label>
      <label>{t("Skill", "المهارة")} <select value={selected ? selection : ""} onChange={(event) => setSelection(event.target.value)}>
        <option value="">{matches.length ? t("Choose skill", "اختر مهارة") : t("No matching skills", "لا توجد مهارات مطابقة")}</option>
        {[...groups].sort(([first], [second]) => first.localeCompare(second)).map(([group, skills]) => (
          <optgroup key={group} label={group}>
            {skills.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </optgroup>
        ))}
      </select></label>
      <button type="button" className="btn btn-outline" disabled={!selected || assigned.length >= assignmentLimit}
        onClick={addSkill}>{t("Assign skill", "تعيين مهارة")}</button>
    </div>
    {groupStages(assigned).map(({ title, skills }) => title
      ? <details className="admin-curriculum-stage" key={skills[0].id}>
        <summary>{title} · {skills.length} {skills.length === 1 ? t("skill", "مهارة") : t("skills", "مهارات")}</summary>
        {renderSkills(skills)}
      </details>
      : <div key={skills[0].id}>{renderSkills(skills)}</div>)}
    {!assigned.length && <p>{t("Choose a template or add skills individually.", "اختر قالبًا أو أضف المهارات واحدة تلو الأخرى.")}</p>}
  </fieldset>;
}
