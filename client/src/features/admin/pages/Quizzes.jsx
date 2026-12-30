import { useLanguage } from "../../../hooks/useLanguage";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { faClipboardCheck } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Header, Icon } from "../../../components/ui/SharedUi";
import AdminTable from "../components/AdminTable";
import { AdminStatus } from "../components/AdminData";
import RecordManager from "../components/RecordManager";
import SkillAssessmentCards from "../components/SkillAssessmentCards";
import QuizGeneration from "../../learning/components/QuizGeneration";
import { adminError, saveAdmin } from "../services/adminService";

const getFields = (t) => [
  { name: "title", label: t("Title", "العنوان"), required: true, maxLength: 255 },
  { name: "path_id", label: t("Learning path", "مسار التعلّم"), resource: "paths" },
  { name: "skill_id", label: t("Skill", "المهارة"), resource: "skills" },
  { name: "source_lesson_id", label: t("Source lesson", "الدرس المصدر"), resource: "lessons" },
  { name: "passing_score", label: t("Passing score (%)", "درجة النجاح (%)"), type: "number", min: 0, initial: 70, required: true },
  { name: "time_limit_minutes", label: t("Time limit (minutes)", "المدة المحددة بالدقائق"), type: "number", min: 1 },
  { name: "max_attempts", label: t("Maximum attempts", "الحد الأقصى للمحاولات"), type: "number", min: 1 },
  { name: "status", label: t("Publishing status", "حالة النشر"), choices: [["draft", t("Draft", "مسودة")], ["published", t("Published", "منشور")]], initial: "draft", required: true },
];

const newQuestion = () => ({ skill_id: "", text: "", explanation: "", points: 1, correct: 0, options: [{ text: "" }, { text: "" }] });

function QuestionEditor({ values, change, busy, options, placementSkills }) {
  const { t } = useLanguage();
  const { questions } = values;
  const selectedPath = options?.path_id?.find((path) => String(path.id) === String(values.path_id));
  const skills = placementSkills ?? selectedPath?.skills?.filter((skill) => skill.pivot?.is_required)
    ?? options?.skill_id?.filter((skill) => String(skill.id) === String(values.skill_id)) ?? [];

  function update(index, changes) {
    change("questions", questions.map((item, position) => position === index ? { ...item, ...changes } : item));
  }

  return <fieldset className="admin-editor-group" disabled={busy || !options}>
    <legend>{t("Questions", "الأسئلة")}</legend>
    <p>{skills.length ? t("Each question has one correct answer.", "لكل سؤال إجابة صحيحة واحدة.") : t("Select a skill or learning path to start adding questions.", "اختر مهارة أو مسار تعلّم لإضافة الأسئلة.")}</p>
    {questions.map((question, index) => <fieldset className="admin-editor-group admin-question" key={index}>
      <legend>{t("Question", "السؤال")} {index + 1}</legend>
      <label>{t("Question", "السؤال")} <textarea required maxLength={4000} value={question.text} onChange={(event) => update(index, { text: event.target.value })} /></label>
      <label>{t("Skill", "المهارة")} <select value={question.skill_id} required onChange={(event) => update(index, { skill_id: event.target.value })}>
        <option value="">{t("Choose skill", "اختر مهارة")}</option>
        {skills.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>{t("Points", "النقاط")} <input type="number" value={question.points} min="1" max="1000" required onChange={(event) => update(index, { points: event.target.value })} /></label>
      <label>{t("Explanation", "التفسير")} <textarea maxLength={4000} value={question.explanation ?? ""} onChange={(event) => update(index, { explanation: event.target.value })} /></label>
      {question.options.map((option, position) => <div className="admin-assignments" key={position}>
        <label>{t("Option", "الخيار")} {position + 1} <input required maxLength={2000} value={option.text} onChange={(event) =>
          update(index, { options: question.options.map((item, slot) => slot === position ? { text: event.target.value } : item) })} /></label>
        <label className="sp-check"><input type="radio" name={`correct-${index}`} checked={question.correct === position} onChange={() => update(index, { correct: position })} /> {t("Correct answer", "الإجابة الصحيحة")} {position + 1}</label>
        {question.options.length > 2 && <button className="btn btn-outline" type="button" onClick={() => update(index, {
          options: question.options.filter((_, slot) => slot !== position),
          correct: question.correct === position ? 0 : question.correct - Number(question.correct > position),
        })}>{t("Remove option", "حذف الخيار")}</button>}
      </div>)}
      <div className="sp-actions">
        <button className="btn btn-outline" type="button" disabled={question.options.length >= 10} onClick={() => update(index, { options: [...question.options, { text: "" }] })}>{t("Add option", "إضافة خيار")}</button>
        <button className="btn btn-outline" type="button" onClick={() => change("questions", questions.filter((_, position) => position !== index))}>{t("Remove question", "حذف السؤال")}</button>
      </div>
    </fieldset>)}
    <button className="btn btn-outline" type="button" disabled={questions.length >= 100 || !skills.length} onClick={() =>
      change("questions", [...questions, { ...newQuestion(), skill_id: skills.length === 1 ? skills[0].id : "" }])}>{t("Add question", "إضافة سؤال")}</button>
  </fieldset>;
}

function QuizDetails({ record, onArchive, onEdit }) {
  const { t } = useLanguage();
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
      setError(adminError(failure, t("Unable to archive the assessment.", "تعذّرت أرشفة التقييم.")));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <p>{record.path?.title ?? record.skill?.name} · <AdminStatus value={record.status} /> · {record.source === "ai" ? t("AI", "الذكاء الاصطناعي") : record.source === "manual" ? t("Manual", "يدوي") : record.source}</p>
    <p>{t(`${record.questions.length} questions · Passing score ${record.passing_score}% · ${record.completed_count} submitted of ${record.submissions_count} started attempts`,
      `عدد الأسئلة ${record.questions.length} · درجة النجاح ${record.passing_score}% · المحاولات المسلّمة ${record.completed_count} من ${record.submissions_count}`)}</p>
    {record.source_lesson && <p>{t("Source lesson", "الدرس المصدر")} · {record.source_lesson.title}</p>}
    <details><summary>{t("View questions and answers", "عرض الأسئلة والإجابات")}</summary><ol>{record.questions.map((question) =>
      <li key={question.id}>{question.text} · {question.points} {t("points", "نقطة")} <ul>{question.options.map((option) =>
        <li key={option.id}>{option.text}{option.is_correct && t(" (correct)", " (صحيحة)")}</li>)}</ul></li>,
    )}</ol></details>
    <div className="sp-actions">
      {onEdit && <button type="button" className="btn btn-primary" onClick={onEdit}>{t("Edit and publish", "تعديل ونشر")}</button>}
      {record.status !== "archived" && <button type="button" className="btn btn-outline" onClick={() => setConfirm(true)}>{t("Archive assessment", "أرشفة التقييم")}</button>}
    </div>
    {confirm && <Confirm title={t(`Archive ${record.title}?`, `أرشفة ${record.title}؟`)} label={t("Archive", "أرشفة")} busy={busy} onConfirm={archive} onCancel={() => setConfirm(false)}>
      <p>{t("Existing submission history will be preserved.", "سيبقى سجل التسليمات محفوظاً.")}</p>
      {error && <p className="sp-notice error" role="alert">{error}</p>}
    </Confirm>}
    <AdminTable resource={`quizzes/${record.id}/submissions`} title={t("Assessment attempts", "محاولات التقييم")} columns={[t("Learner", "المتعلّم"), t("Started", "البداية"), t("Submitted", "التسليم"), t("Score", "النتيجة")]}
      renderRow={(attempt) => <tr key={attempt.id}><th scope="row">{attempt.enrollment?.user?.name}</th>
        <td>{new Date(attempt.started_at).toLocaleString()}</td><td>{attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : t("In progress", "قيد التنفيذ")}</td>
        <td>{attempt.score_percent === null ? "—" : `${attempt.score_percent}%`}</td></tr>} />
  </>;
}

export function AssessmentLibrary({ placement, revision, onChanged }) {
  const { t } = useLanguage();
  const isPlacement = Boolean(placement);
  const fields = useMemo(() => {
    const all = getFields(t);
    return isPlacement ? all.filter(({ name }) => !["path_id", "skill_id", "source_lesson_id"].includes(name)) : all;
  }, [isPlacement, t]);
  const [status, setStatus] = useState("");
  return <RecordManager headingAs="h2" resource="quizzes" title={placement ? t("Assessments for this path", "تقييمات هذا المسار") : t("Assessment library", "مكتبة التقييمات")} noun={t("assessment", "تقييم")} icon={faClipboardCheck}
    description={placement ? t("Add a manual assessment, review drafts, or view learner attempts.", "أضف تقييماً يدوياً أو راجع المسودات ومحاولات المتعلّمين.") : t("Write and publish assessments, and review learner attempts.", "أعدّ التقييمات وانشرها وراجع محاولات المتعلّمين.")}
    revision={revision} onChanged={onChanged} createDefaults={placement ? { path_id: placement.pathId, title: `${placement.title.slice(0, 245)} placement` } : undefined}
    fields={fields} columns={[t("Assessment", "التقييم"), t("Assigned to", "المسار أو المهارة"), t("Status", "الحالة"), t("Questions", "الأسئلة"), t("Attempts", "المحاولات")]}
    filters={{ status: status || undefined, path_id: placement?.pathId }}
    filterControls={(resetPage) => <label>{t("Status", "الحالة")} <select value={status} onChange={(event) => {
      setStatus(event.target.value);
      resetPage();
    }}><option value="">{t("All statuses", "كل الحالات")}</option><option value="draft">{t("Draft", "مسودة")}</option><option value="published">{t("Published", "منشور")}</option><option value="archived">{t("Archived", "مؤرشف")}</option></select></label>}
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
      ? <p>{t("This assessment belongs to a different learning path.", "ينتمي هذا التقييم إلى مسار تعلّم آخر.")}</p>
      : <QuizDetails record={record} onArchive={onArchive} onEdit={onEdit} />}
  />;
}

export default function Quizzes() {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const edit = params.get("edit");
  const library = params.get("view") === "library" || Boolean(edit);
  const generating = params.get("view") === "generate" && !edit;
  return <>
    <Header title={<><Icon icon={faClipboardCheck} /> {t("Assessments", "التقييمات")}</>} action={
      <Link className="btn btn-primary" to={generating ? "?view=skills" : "?view=generate"}>
        {generating ? t("Close generator", "إغلاق أداة التوليد") : t("Generate questions", "توليد الأسئلة")}
      </Link>
    }>{t("Create skill assessments and manage published assessments and learner attempts.", "أنشئ تقييمات المهارات وأدِر التقييمات المنشورة ومحاولات المتعلّمين.")}</Header>
    <nav className="assessment-workspace-tabs" aria-label={t("Assessment views", "أقسام التقييمات")}>
      <Link to="?view=skills" aria-current={!library && !generating ? "page" : undefined}>{t("By skill", "حسب المهارة")}</Link>
      <Link to="?view=library" aria-current={library ? "page" : undefined}>{t("Assessment library", "مكتبة التقييمات")}</Link>
      <Link to="/admin/placement-assessments">{t("Placement assessments", "تقييمات تحديد المستوى")}</Link>
    </nav>
    {generating ? <QuizGeneration base="/api/admin" skillsUrl="/api/admin/quizzes/generation-skills"
      initialSkill={params.get("skill") ?? ""}
      emptyMessage={<p>{t("No skills are ready. Publish a lesson with a transcript, or review existing drafts in the", "لا توجد مهارات جاهزة. انشر درسًا بنص مفرّغ أو راجع المسودات في")} <Link to="?view=library">{t("assessment library", "مكتبة التقييمات")}</Link>.</p>} />
      : library ? <AssessmentLibrary key={edit ?? "library"} /> : <SkillAssessmentCards />}
  </>;
}
