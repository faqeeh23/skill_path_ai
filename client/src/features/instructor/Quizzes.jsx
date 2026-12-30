import { useLanguage } from "../../hooks/useLanguage";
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

const filters = (t) => [["", t("All statuses", "كل الحالات")], ["draft", t("Draft", "مسودة")], ["published", t("Published", "منشور")], ["archived", t("Archived", "مؤرشف")]];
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
  const { t } = useLanguage();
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
      setError(Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ?? failure.response?.data?.message ?? t("Unable to save the assessment.", "تعذّر حفظ التقييم."));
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
          <h2 ref={heading} tabIndex={-1}>{editing.id ? t("Review assessment", "مراجعة التقييم") : t("Write an assessment", "إعداد تقييم")}</h2>
          <StatusPill value={editing.status} />
        </div>
        {locked && <p>{t("Questions are locked after publication, archiving, or the first learner attempt.", "تُقفل الأسئلة بعد النشر أو الأرشفة أو أول محاولة للمتعلّم.")}</p>}
        <fieldset className="instructor-quiz-fields sp-form" disabled={locked || busy}>
          <label>{t("Title", "العنوان")}<input required maxLength={255} value={editing.title} onChange={(event) => update("title", event.target.value)} /></label>
          <div className="sp-form-grid">
            {!editing.path_id && !locked && <label>{t("Skill", "المهارة")}<select required value={editing.skill_id ?? ""} onChange={(event) => {
              const skill = event.target.value;
              setEditing((current) => ({ ...current, skill_id: skill, questions: current.questions.map((question) => ({ ...question, skill_id: skill })) }));
            }}>
              <option value="">{skills.loading ? t("Loading skills…", "جارٍ تحميل المهارات…") : t("Choose a skill", "اختر مهارة")}</option>
              {skills.data?.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
            </select></label>}
            <label>{t("Time limit (minutes)", "المهلة بالدقائق")}<input type="number" min="1" max="1440" value={editing.time_limit_minutes ?? ""} onChange={(event) => update("time_limit_minutes", event.target.value)} /></label>
            <label>{t("Passing score (%)", "نسبة النجاح (%)")}<input required type="number" min="0" max="100" value={editing.passing_score} onChange={(event) => update("passing_score", event.target.value)} /></label>
            <label>{t("Maximum attempts", "الحدّ الأقصى للمحاولات")}<input type="number" min="1" max="100" placeholder={t("Unlimited", "غير محدود")} value={editing.max_attempts ?? ""} onChange={(event) => update("max_attempts", event.target.value)} /></label>
          </div>
          {skills.error && <Notice error>{skills.error}</Notice>}
          <h3>{t("Questions", "الأسئلة")} <span>{editing.questions.length}</span></h3>
          {editing.questions.map((question, index) => (
            <fieldset className="learning-question-editor" key={question.id ?? question.localId}>
              <legend>{t("Question", "السؤال")} {index + 1}</legend>
              <label>{t("Question text", "نص السؤال")}<textarea dir="auto" required rows={2} maxLength={4000} value={question.text} onChange={(event) => editQuestion(index, { text: event.target.value })} /></label>
              <div className="instructor-answers" role="group" aria-label={t("Answer choices", "خيارات الإجابة")}>
                {question.options.map((option, optionIndex) => (
                  <div className="instructor-answer" key={optionIndex}>
                    <label className="sp-check">
                      <input type="radio" name={`correct-${index}`} checked={Boolean(option.is_correct)} onChange={() => editQuestion(index, {
                        options: question.options.map((item, i) => ({ ...item, is_correct: i === optionIndex })),
                      })} />
                      {t("Correct", "صحيحة")}
                    </label>
                    <label>{t("Answer", "الإجابة")} {optionIndex + 1}<input required maxLength={2000} value={option.text} onChange={(event) => editQuestion(index, {
                      options: question.options.map((item, i) => i === optionIndex ? { ...item, text: event.target.value } : item),
                    })} /></label>
                  </div>
                ))}
              </div>
              <div className="sp-form-grid">
                <label>{t("Explanation", "التفسير")}<textarea rows={2} maxLength={4000} value={question.explanation ?? ""} onChange={(event) => editQuestion(index, { explanation: event.target.value })} /></label>
                <label>{t("Points", "النقاط")}<input required type="number" min="1" max="1000" value={question.points} onChange={(event) => editQuestion(index, { points: event.target.value })} /></label>
              </div>
              {!locked && <button type="button" className="btn btn-outline" onClick={() => update("questions", editing.questions.filter((_, i) => i !== index))}>{t("Remove question", "حذف السؤال")}</button>}
            </fieldset>
          ))}
          {!locked && !editing.path_id && <button type="button" className="btn btn-outline" disabled={!editing.skill_id || editing.questions.length >= 100} onClick={() => update("questions", [...editing.questions, newQuestion(editing.skill_id)])}>{t("Add question", "إضافة سؤال")}</button>}
          {!locked && !editing.skill_id && !editing.path_id && <p>{t("Choose a skill before adding questions.", "اختر مهارة قبل إضافة الأسئلة.")}</p>}
        </fieldset>
        {editing.source === "ai" && !locked && <p>{t("Review the questions and correct answers before publishing.", "راجع الأسئلة والإجابات الصحيحة قبل النشر.")}</p>}
        {!archive && error && <Notice error>{error}</Notice>}
        <div className="sp-actions instructor-editor-footer">
          {!locked && <button className="btn btn-outline" value="draft" disabled={busy}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save draft", "حفظ المسودة")}</button>}
          {!locked && <button className="btn btn-primary" value="published" disabled={busy || editing.questions.length === 0}>{t("Publish assessment", "نشر التقييم")}</button>}
          <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>{t("Back to assessments", "العودة إلى التقييمات")}</button>
          {editing.id && editing.status !== "archived" && <button type="button" className="btn btn-outline instructor-archive" disabled={busy} onClick={() => { setError(""); setArchive(true); }}>{t("Archive", "أرشفة")}</button>}
        </div>
      </form>
      {archive && <Confirm title={t("Archive this assessment?", "هل تريد أرشفة هذا التقييم؟")} label={t("Archive assessment", "أرشفة التقييم")} busy={busy} onCancel={() => setArchive(false)} onConfirm={() => save("archived")}>
        <p>{t("Learners will no longer be able to start this assessment.", "لن يتمكن المتعلّمون من بدء هذا التقييم.")}</p>
        {error && <Notice error>{error}</Notice>}
      </Confirm>}
    </>
  );
}

export default function InstructorQuizzes() {
  const { t } = useLanguage();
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
    setNotice({ message: status === "published" ? t("Assessment published.", "نُشر التقييم.") : status === "archived" ? t("Assessment archived.", "تمت أرشفة التقييم.") : t("Draft saved.", "حُفظت المسودة.") });
  }

  return (
    <>
      <Header title={t("Assessments", "التقييمات")} action={!editing && <div className="sp-actions">
        <button type="button" className="btn btn-outline" aria-expanded={generating} aria-controls="instructor-assessment-generation" onClick={toggleGeneration}>
          {generating ? t("Close generator", "إغلاق أداة التوليد") : t("Generate questions", "توليد الأسئلة")}
        </button>
        <Link className="btn btn-primary" to={editLink()} onClick={() => setNotice(null)}>{t("Write assessment", "إعداد تقييم")}</Link>
      </div>}>
        {t("Write questions, review generated drafts, and publish assessments.", "اكتب الأسئلة وراجع المسودات المولّدة وانشر التقييمات.")}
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
            emptyMessage={<p>{t("Go to", "انتقل إلى")} <Link to="/instructor/lessons?filter=ready">{t("Lessons", "الدروس")}</Link> {t("and submit a lesson with a transcript for admin approval.", "وأرسل درساً بنصّه للحصول على موافقة الإدارة.")}</p>}
            onQueued={resource.refresh}
          />}
        </div>
        <InstructorFilters list={list} searchLabel={t("Search assessment titles", "البحث في عناوين التقييمات")} options={filters(t)} />
        <ResourceState resource={resource}>
          <section className="instructor-list" aria-label={t("Your assessments", "تقييماتك")}>
            <div className="instructor-list-heading"><h2>{t("Your assessments", "تقييماتك")}</h2><span>{resource.data?.total ?? 0} {t("results", "نتيجة")}</span></div>
            {resource.data?.data.map((row) => (
              <article className="instructor-row instructor-record-row" key={row.id}>
                <div>
                  <h3>{row.title}</h3>
                  <div className="instructor-meta">
                    <span>{row.skill?.name ?? t("Learning path", "مسار التعلّم")}</span><span>{row.questions_count} {t("questions", "سؤال")}</span>
                    {row.source === "ai" && <span>{t("AI-generated", "مولّد بالذكاء الاصطناعي")}</span>}
                  </div>
                </div>
                <div className="instructor-meta"><StatusPill value={row.status} /></div>
                <Link className="btn btn-outline" to={editLink(row)} onClick={() => setNotice(null)}>
                  {row.status === "draft" ? t("Review draft", "مراجعة المسودة") : t("View assessment", "عرض التقييم")}
                </Link>
              </article>
            ))}
            {resource.data?.data.length === 0 && <div className="instructor-empty">
              <h3>{list.search || list.filter ? t("No matching assessments", "لا توجد تقييمات مطابقة") : t("No assessments yet", "لا توجد تقييمات بعد")}</h3>
              <p>{list.search || list.filter ? t("Try another search or filter.", "جرّب بحثاً أو مرشحاً آخر.") : t("Write an assessment or generate a draft from a published lesson.", "أعدّ تقييماً أو ولّد مسودة من درس منشور.")}</p>
            </div>}
          </section>
          <InstructorPagination data={resource.data} page={list.page} setPage={list.setPage} />
        </ResourceState>
      </>}
    </>
  );
}

function LoadAssessmentEditor({ id, onClose, onSaved }) {
  const { t } = useLanguage();
  const resource = useResource(`/api/instructor/quizzes/${id}`);
  return <>
    {(resource.loading || resource.error) && <button type="button" className="btn btn-outline" onClick={onClose}>{t("Back to assessments", "العودة إلى التقييمات")}</button>}
    <ResourceState resource={resource}>
      {resource.data && <AssessmentEditor assessment={resource.data} onClose={onClose} onSaved={onSaved} />}
    </ResourceState>
  </>;
}
