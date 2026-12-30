import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useMemo, useState } from "react";
import { faRoute } from "@fortawesome/free-solid-svg-icons";
import { Link, useSearchParams } from "react-router";
import PathTechnologyMarks from "../../../components/ui/PathTechnologyMarks";
import { listCareerGoals } from "../../services/careerGoalService";
import PathCurriculumEditor from "../components/PathCurriculumEditor";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";

const getFields = (t) => [
  {
    name: "career_goal_id", label: t("Career goal", "الهدف المهني"), resource: "career-goals", required: true,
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
  { name: "title", label: t("Title", "العنوان"), required: true, maxLength: 255 },
  { name: "description", label: t("Description", "الوصف"), type: "textarea", maxLength: 10000 },
  { name: "thumbnail_url", label: t("Cloudinary thumbnail URL", "رابط الصورة المصغّرة في Cloudinary"), type: "url", maxLength: 255 },
  { name: "project_guide_lesson_id", label: t("Project guide lesson", "درس دليل المشروع"), resource: "lessons" },
  { name: "is_active", label: t("Active and available to learners", "نشط ومتاح للمتعلّمين"), type: "checkbox", initial: true },
  { name: "assignments", resource: "skill-options", filters: { assignable: 1 }, type: "hidden" },
];

function changeCareerGoal(goalId, { record, values, update }) {
  update(!record.id && values.template_slug
    ? { career_goal_id: goalId, template_slug: "", template_version: null, assigned: [] }
    : { career_goal_id: goalId });
}

function PathTemplatePicker({ goalId, selectedId, templates, update, busy }) {
  const { t } = useLanguage();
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
    <label>{t("Learning path template", "قالب مسار التعلّم")} <select value={selectedId ?? ""} onChange={choose}
      disabled={busy || !goalId || !choices.some(({ available }) => available)}>
      <option value="">{t("Custom path", "مسار مخصّص")}</option>
      {choices.map(({ id, title, available }) => <option key={id} value={id} disabled={!available}>{title}</option>)}
    </select></label>
    {unavailable && <p>{t("The template catalog needs to be imported before templates can be selected.", "استورد مكتبة القوالب أولاً لتتمكن من اختيار قالب.")}</p>}
  </>;
}

export default function LearningPaths() {
  const { t } = useLanguage();
  const fields = useMemo(() => getFields(t), [t]);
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

  return <RecordManager resource="paths" title={t("Learning paths", "مسارات التعلّم")} noun={t("learning path", "مسار تعلّم")} icon={faRoute}
    headingAs="h2" createDefaults={goalId ? { career_goal_id: goalId } : undefined}
    description={t("Choose a career goal, then build the curriculum from a template or assign skills directly.", "اختر هدفاً مهنياً ثم أنشئ المنهج من قالب أو أضف المهارات مباشرة.")}
    columns={[t("Path", "المسار"), t("Career goal", "الهدف المهني"), t("Skills", "المهارات"), t("Enrollments", "الالتحاقات"), t("Status", "الحالة")]}
    fields={fields}
    filters={{ is_active: active || undefined, career_goal_id: goalId || undefined, skill_id: skillId || undefined }}
    filterControls={(resetPage) => <>
      <label>{t("Career goal", "الهدف المهني")} <select value={goalId} disabled={!goalOptions || Boolean(goalOptions.error)}
        onChange={(event) => {
          changeFilter("career_goal_id", event.target.value);
          resetPage();
        }}>
        <option value="">{t("All career goals", "كل الأهداف المهنية")}</option>
        {goalId && !selectedGoal && <option value={goalId}>{t("Selected goal", "الهدف المحدّد")}</option>}
        {goals.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>{t("Status", "الحالة")} <select value={active} onChange={(event) => {
        setActive(event.target.value);
        resetPage();
      }}><option value="">{t("All statuses", "كل الحالات")}</option><option value="1">{t("Active", "نشط")}</option><option value="0">{t("Inactive", "غير نشط")}</option></select></label>
      {goalOptions?.error && <p role="status">{t("Career goal options are unavailable.", "خيارات الأهداف المهنية غير متاحة.")}
        {goalId && <> <button type="button" className="btn btn-outline"
          onClick={() => { changeFilter("career_goal_id", ""); resetPage(); }}>{t("Clear goal filter", "إزالة تصفية الهدف")}</button></>}
      </p>}
      {skillId && <button type="button" className="btn btn-outline" onClick={() => { changeFilter("skill_id", ""); resetPage(); }}>{t("Clear skill filter", "إزالة تصفية المهارة")}</button>}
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
      <p>{record.description || t("No description.", "لا يوجد وصف.")}</p>
      <Link to="/admin/curriculum/readiness">{t("Review required outcome coverage and responsible instructors", "مراجعة تغطية نواتج التعلّم المطلوبة والمدرّسين المسؤولين")}</Link>
      {record.career_goal && <p>{t("Career goal ·", "الهدف المهني ·")} {record.career_goal.name}</p>}
      <p>{t(`${record.enrollments_count} enrollments · ${record.completed_curricula_count} with every assigned lesson completed`,
        `الالتحاقات ${record.enrollments_count} · أتمّ جميع الدروس المعيّنة ${record.completed_curricula_count}`)}</p>
      <Link to={`/admin/enrollments?path_id=${record.id}`}>{t("View enrollments", "عرض الالتحاقات")}</Link>
      {record.project_guide_lesson && <p>{t("Project guide ·", "دليل المشروع ·")} {record.project_guide_lesson.title}</p>}
      <details className="admin-curriculum-stage">
        <summary>{t("Assigned skills ·", "المهارات المسندة ·")} {record.skills.length}</summary>
        <ul>{record.skills.map((skill) => <li key={skill.id}>{skill.name}
        {skill.pivot.stage && <> · {skill.pivot.stage}</>}
        {skill.pivot.is_required === false && <> · {t("Optional", "اختيارية")}</>}
        {t(" · Importance ", " · الأهمية ")}{skill.pivot.importance_score}{t(" · Target mastery ", " · الإتقان المستهدف ")}{skill.pivot.target_mastery}</li>)}</ul>
      </details>
    </>}
  />;
}
