import { useLanguage } from "../../../hooks/useLanguage.js";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import ProposalReview from "../../projects/ProposalReview";
import { Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { LearnerPageHeader } from "../LearnerWorkspace";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";

function IdeaEditor({ enrollment, onCancel, onSaved }) {
  const { t } = useLanguage();
  const project = enrollment.project;
  const [form, setForm] = useState({
    title: project?.title ?? "",
    description: project?.description ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await getCsrfCookie();
      await api.post("/api/student/project-proposals", {
        ...form,
        proposal_revision: project?.proposal_revision ?? 0,
        enrollment_id: enrollment.id,
      });
      onSaved();
    } catch (failure) {
      setError(
        Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ??
          failure.response?.data?.message ??
          t("Unable to save. Your draft is retained for retry.", "تعذّر الحفظ. بقيت المسودة متاحة لإعادة المحاولة."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="sp-form learner-panel learner-panel-body learner-project-editor" onSubmit={save}>
      <h2>{project ? t("Revise your idea", "عدّل فكرتك") : t("Describe your project idea", "صف فكرة مشروعك")}</h2>
      <p>
        {enrollment.path.title}{t(". Saving a revision requests another review by your instructor and replaces the previous decision.", ". عند حفظ التعديل، تُرسل الفكرة إلى المدرّس لمراجعتها مجددًا ويُلغى القرار السابق.")}
      </p>
      <Notice error>{error}</Notice>
      <label>
        {t("Project title", "عنوان المشروع")}
        <input
          autoFocus
          required
          maxLength={150}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
      </label>
      <label>
        {t("Problem, approach and skills demonstrated", "المشكلة والحل المقترح والمهارات المستخدمة")}
        <textarea
          required
          minLength={30}
          maxLength={6000}
          rows={9}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      <div className="sp-actions">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? t("Submitting…", "جارٍ التسليم…") : t("Submit for instructor review", "إرسال لمراجعة المدرّس")}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={busy}
          onClick={onCancel}
        >
          {t("Cancel", "إلغاء")}
        </button>
      </div>
    </form>
  );
}

export default function ProjectProposals() {
  const { t } = useLanguage();
  const decisionLabels = {
    approved: t("Approved", "مقبولة"),
    needs_changes: t("Changes requested", "مطلوب تعديل"),
    proposed: t("Awaiting review", "بانتظار المراجعة"),
  };
  const access = useResource("/api/billing/entitlements");
  const resource = useResource("/api/student/project-proposals", 15000);
  const [params] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const focusedId = params.get("enrollment");
  const enrollments = (resource.data ?? []).filter((enrollment) => !focusedId || String(enrollment.id) === focusedId);
  const active = enrollments.find((enrollment) => enrollment.status === "active");
  const rows = enrollments.filter((enrollment) => enrollment.project);
  const canSubmit = access.data?.features?.project_proposal === true;
  const isEditing = active && editing === active.id;

  return (
    <div className="learner-workspace learner-account-page">
      <LearnerPageHeader title={t("Your project idea", "فكرة مشروعك")} description={t("Submit a proposal and follow your instructor’s feedback.", "قدّم مقترحًا وتابع ملاحظات المدرّس.")}>
        {active && canSubmit && !isEditing && <button type="button" className="btn btn-primary" onClick={() => setEditing(active.id)}>
          {active.project ? t("Revise idea", "تعديل الفكرة") : t("Propose an idea", "اقتراح فكرة")}
        </button>}
      </LearnerPageHeader>
      <Notice>{notice}</Notice>
      {access.error && <div className="learner-inline-note">
        <Notice error>{access.error}</Notice>
        <button type="button" className="btn btn-outline" onClick={access.refresh}>{t("Check access again", "إعادة التحقق من الصلاحيات")}</button>
      </div>}
      {active && access.data?.features?.project_proposal === false && <aside className="learner-inline-note learner-access-note" aria-label={t("Project submission access", "صلاحية تقديم المشروع")}>
        <div><strong>{t("Submitting or revising an idea requires Pro", "يتطلب تقديم الفكرة أو تعديلها اشتراك Pro")}</strong><p>{t("You can still read your proposals and feedback below.", "يمكنك قراءة مقترحاتك والملاحظات أدناه.")}</p></div>
        <Link className="btn btn-outline" to="/dashboard/billing">{t("View Pro access", "عرض اشتراك Pro")}</Link>
      </aside>}
      <ResourceState resource={resource}>
        {isEditing && canSubmit && (
          <IdeaEditor
            key={`${active.id}-${active.project?.proposal_revision ?? 0}`}
            enrollment={active}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              setNotice(t("Idea saved for instructor review.", "حُفظت الفكرة لمراجعة المدرّس."));
              resource.refresh();
            }}
          />
        )}
        {!rows.length && !isEditing && <section className="learner-panel learner-panel-body">
          <h2>{t("No project proposal yet", "لا يوجد مقترح مشروع بعد")}</h2>
          <p>{active ? t("Your submitted project idea and instructor feedback will appear here.", "ستظهر هنا فكرة المشروع المقدمة وملاحظات المدرّس.") : t("Activate a learning path before proposing an idea.", "فعّل مسارًا تعليميًا قبل اقتراح فكرة.")}</p>
          {!active && <Link to="/dashboard/explore">{t("Explore learning paths", "استكشاف المسارات التعليمية")}</Link>}
        </section>}
        {rows.map(({ id, path, project }) => (
          <article className="learner-panel learner-project-record" key={id}>
            <header className="learner-panel-heading">
              <div><h2>{project.title}</h2><p>{path.title}</p></div>
              <span className="learner-state" data-state={project.status}>
                {decisionLabels[project.status] ?? project.status.replaceAll("_", " ")}
              </span>
            </header>
            <div className="learner-project-grid">
              <section className="learner-panel-body">
                <h3>{t("Proposal", "المقترح")} <span>{t("Revision", "الإصدار")} {project.proposal_revision}</span></h3>
                <p className="learning-preserve-text">{project.description}</p>
              </section>
              <section className="learner-panel-body learner-instructor-feedback">
                <h3>{t("Instructor feedback", "ملاحظات المدرّس")}</h3>
                <p className="learning-preserve-text">{project.ai_feedback ?? t("Your instructor hasn’t left feedback on this revision yet.", "لم يضف المدرّس ملاحظات على هذا الإصدار بعد.")}</p>
              </section>
            </div>
            <details className="learner-panel-disclosure">
              <summary>{t("AI suggestions for this revision", "اقتراحات الذكاء الاصطناعي لهذا الإصدار")}</summary>
              <ProposalReview project={project} />
            </details>
          </article>
        ))}
        {rows.length > 0 && <p className="learner-evidence-footnote">{t("Instructor approval covers the proposal only.", "تشمل موافقة المدرّس المقترح فقط.")}</p>}
      </ResourceState>
    </div>
  );
}
