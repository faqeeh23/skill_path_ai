import { useLanguage } from "../../hooks/useLanguage";
import { useState } from "react";
import { Link } from "react-router";
import { Header, Notice } from "../../components/ui/SharedUi";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState, StatusPill } from "../learning/components/FeatureUi";
import ProposalReview from "../projects/ProposalReview";
import { InstructorFilters, InstructorPagination } from "./InstructorUi";
import { useInstructorList } from "./useInstructorList";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";

const sections = (t) => ({
  paths: { title: t("Learning paths", "مسارات التعلّم"), description: t("See how skills are grouped in each curriculum.", "تعرّف إلى توزيع المهارات في كل منهج."), search: t("Search path titles", "البحث في عناوين المسارات"), empty: t("Learning paths will appear here when they are added to the curriculum.", "ستظهر المسارات هنا عند إضافتها إلى المنهج.") },
  students: { title: t("Learner progress", "تقدّم المتعلّمين"), description: t("See lesson completion and assessment activity on your assigned paths.", "تابع إكمال الدروس والتقييمات على المسارات المسندة إليك."), search: t("Search learner names", "البحث بأسماء المتعلّمين"), empty: t("Learners enrolled on your assigned paths will appear here.", "سيظهر هنا المتعلّمون الملتحقون بالمسارات المسندة إليك.") },
  projects: { title: t("Project reviews", "مراجعة المشاريع"), description: t("Review project ideas, approve a proposal, or request changes.", "راجع أفكار المشاريع ووافق على المقترحات أو اطلب تعديلات."), search: t("Search project titles", "البحث في عناوين المشاريع"), empty: t("Project ideas will appear here when learners submit them for review.", "ستظهر هنا أفكار المشاريع عند إرسالها للمراجعة.") },
});
const projectFilters = (t) => [["", t("All proposals", "كل المقترحات")], ["proposed", t("Awaiting review", "بانتظار المراجعة")], ["needs_changes", t("Changes requested", "مطلوب تعديل")], ["approved", t("Approved", "معتمد")]];

function Review({ row, onSaved, onCancel }) {
  const { t } = useLanguage();
  const [feedback, setFeedback] = useState(row.ai_feedback ?? "");
  const [decision, setDecision] = useState(row.status === "approved" ? "approved" : "needs_changes");
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || stale || feedback.trim().length < 10) return;
    setError("");
    setBusy(true);
    try {
      await getCsrfCookie();
      await api.put(`/api/instructor/projects/${row.id}`, { feedback: feedback.trim(), status: decision, proposal_revision: row.proposal_revision });
      onSaved(decision);
    } catch (failure) {
      setStale(failure.response?.status === 409);
      setError(Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ?? failure.response?.data?.message ?? t("Feedback could not be saved.", "تعذّر حفظ الملاحظات."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="sp-form instructor-project-form" onSubmit={submit}>
      <label>{t("Feedback for the learner", "ملاحظات للمتعلّم")}<textarea dir="auto" required minLength={10} maxLength={6000} rows={4} value={feedback} onChange={(event) => setFeedback(event.target.value)} /></label>
      <label>{t("Decision", "القرار")}<select value={decision} onChange={(event) => setDecision(event.target.value)}>
        <option value="needs_changes">{t("Request changes", "طلب تعديلات")}</option>
        <option value="approved">{t("Approve idea", "الموافقة على الفكرة")}</option>
      </select></label>
      <div className="sp-actions">
        <button className="btn btn-primary" disabled={busy || stale || feedback.trim().length < 10}>{busy ? t("Saving…", "جارٍ الحفظ…") : decision === "approved" ? t("Approve and send", "الموافقة والإرسال") : t("Request changes", "طلب تعديلات")}</button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onCancel}>{stale ? t("Close and reload proposal", "إغلاق المقترح وإعادة تحميله") : t("Cancel review", "إلغاء المراجعة")}</button>
      </div>
      {error && <Notice error>{error}</Notice>}
    </form>
  );
}

function PathRow({ row }) {
  const { t } = useLanguage();
  return (
    <details className="instructor-disclosure">
      <summary>
        <div><h3>{row.title}</h3><span>{row.career_goal?.name}</span></div>
        <div className="instructor-meta"><span>{row.skills?.length ?? 0} {t("skills", "مهارة")}</span><span>{row.enrollments_count} {t("enrollments", "التحاقات")}</span></div>
      </summary>
      <div className="instructor-disclosure-body">
        {row.description && <p>{row.description}</p>}
        {row.skills?.length > 0 && <ul className="instructor-skills" aria-label={t("Path skills", "مهارات المسار")}>
          {row.skills.map((skill) => <li key={skill.id}>{skill.name}</li>)}
        </ul>}
      </div>
    </details>
  );
}

function LearnerRow({ row }) {
  const { t } = useLanguage();
  const name = row.user?.name ?? t("Learner", "متعلّم");
  return (
    <article className="instructor-row instructor-learner-row">
      <div><h3>{name}</h3><div className="instructor-meta"><span>{row.path?.title}</span><StatusPill value={row.status} /></div></div>
      <div className="instructor-learner-progress">
        <span>{row.completed_lessons_count} {t("of", "من")} {row.path_items_count} {t("lessons completed", "درساً مكتملاً")}</span>
        <progress value={row.completed_lessons_count} max={row.path_items_count || 1} aria-label={t(`Lesson completion for ${name}`, `إكمال الدروس للمتعلّم ${name}`)} />
      </div>
      <div className="instructor-meta">{row.quiz_submissions_count} {t("assessment attempts", "محاولة تقييم")}</div>
    </article>
  );
}

function ProjectRow({ row, open, onToggle, onSaved, onCancel }) {
  const { t } = useLanguage();
  const status = row.status === "proposed" ? t("Awaiting review", "بانتظار المراجعة") : row.status === "needs_changes" ? t("Changes requested", "مطلوب تعديل") : undefined;
  return (
    <article>
      <div className="instructor-row instructor-record-row">
        <div><h3>{row.title}</h3><div className="instructor-meta"><span>{row.enrollment?.user?.name}</span><span>{row.enrollment?.path?.title}</span></div></div>
        <div className="instructor-meta"><StatusPill value={row.status} label={status} /></div>
        <button type="button" className={open || row.status !== "proposed" ? "btn btn-outline" : "btn btn-primary"} aria-expanded={open} aria-controls={`instructor-project-${row.id}`} onClick={onToggle}>
          {open ? t("Close proposal", "إغلاق المقترح") : row.status === "proposed" ? t("Review proposal", "مراجعة المقترح") : t("View proposal", "عرض المقترح")}
        </button>
      </div>
      <div id={`instructor-project-${row.id}`} hidden={!open}>
        {open && <div className="instructor-project-detail">
          <div>
            <h4>{t("Project idea", "فكرة المشروع")}</h4>
            <p className="learning-preserve-text">{row.description}</p>
            {row.ai_review && <details className="instructor-ai-review"><summary>{t("AI suggestions", "اقتراحات الذكاء الاصطناعي")}</summary><ProposalReview project={row} /></details>}
          </div>
          <Review key={`${row.id}-${row.proposal_revision}`} row={row} onSaved={onSaved} onCancel={onCancel} />
        </div>}
      </div>
    </article>
  );
}

export default function InstructorRecords({ section }) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const list = useInstructorList(section);
  const resource = useResource(list.url);
  const config = sections(t)[section];
  const results = resource.data?.data ?? [];

  function close() {
    setSelected(null);
    resource.refresh();
  }

  return (
    <>
      <Header title={config.title}>{config.description}</Header>
      {notice && <Notice>{notice}</Notice>}
      <InstructorFilters list={list} searchLabel={config.search} options={section === "projects" ? projectFilters(t) : undefined} />
      <ResourceState resource={resource}>
        <section className="instructor-list" aria-label={config.title}>
          <div className="instructor-list-heading"><h2>{section === "projects" ? t("Proposals", "المقترحات") : config.title}</h2><span>{resource.data?.total ?? 0} {t("results", "نتيجة")}</span></div>
          {results.map((row) => section === "paths" ? (
            <PathRow key={row.id} row={row} />
          ) : section === "students" ? (
            <LearnerRow key={row.id} row={row} />
          ) : (
            <ProjectRow key={row.id} row={row} open={selected === row.id} onToggle={() => setSelected(selected === row.id ? null : row.id)}
              onCancel={close} onSaved={(decision) => {
                close();
                setNotice(decision === "approved" ? t("Project idea approved.", "تمت الموافقة على فكرة المشروع.") : t("Changes requested.", "أُرسل طلب التعديلات."));
              }} />
          ))}
          {results.length === 0 && <div className="instructor-empty">
            <h3>{list.search || list.filter ? t("No matching results", "لا توجد نتائج مطابقة") : t("Nothing to review yet", "لا يوجد ما يتطلّب المراجعة حالياً")}</h3>
            <p>{list.search || list.filter ? t("Try another search or filter.", "جرّب بحثاً أو مرشحاً آخر.") : config.empty}</p>
            {!list.search && !list.filter && section === "students" && <Link className="btn btn-outline" to="/instructor/lessons">{t("View lessons", "عرض الدروس")}</Link>}
          </div>}
        </section>
        <InstructorPagination data={resource.data} page={list.page} setPage={list.setPage} />
      </ResourceState>
    </>
  );
}
