import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useEffectEvent, useState } from "react";
import { Link } from "react-router";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import { Notice } from "../../../components/ui/SharedUi";
import { ResourceState } from "../../learning/components/FeatureUi";
import { useResource } from "../../learning/hooks/useResource";
import { AdminStatus } from "./AdminData";
import "./SkillAssessmentCards.css";

const PAGE_SIZE = 12;
const arabicStatus = {
  Queued: "قيد الانتظار", Generating: "جارٍ التوليد", "Generation failed": "تعذّر التوليد",
  "Draft ready": "المسودة جاهزة", Published: "منشور", "Ready to generate": "جاهز للتوليد",
  "Needs lesson content": "يحتاج إلى محتوى للدرس",
};
const queued = (request) => request?.status === "queued" || request?.status === "running";

function cardStatus(skill, request) {
  if (queued(request)) return request.status === "queued" ? "Queued" : "Generating";
  if (request?.status === "failed") return "Generation failed";
  if (skill.draft_id) return "Draft ready";
  if (skill.published_id) return "Published";
  if (skill.has_context) return "Ready to generate";
  return "Needs lesson content";
}

function assessmentLink(id) {
  return `?view=library&edit=${id}`;
}

export default function SkillAssessmentCards() {
  const { t } = useLanguage();
  const catalog = useResource("/api/admin/quizzes/generation-skills");
  const requests = useResource("/api/admin/quiz-generation-requests");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [readyOnly, setReadyOnly] = useState(false);
  const [page, setPage] = useState(1);
  const skills = catalog.data?.skills ?? [];
  const groups = [...new Set(skills.map((skill) => skill.group).filter(Boolean))].sort();
  const bySkill = new Map();
  for (const request of requests.data ?? []) {
    if (!bySkill.has(request.skill_id)) bySkill.set(request.skill_id, request);
  }
  const pending = [...bySkill.values()].some(queued);
  const refresh = useEffectEvent(() => {
    requests.refresh();
    catalog.refresh();
  });
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => refresh(), 5000);
    return () => clearInterval(timer);
  }, [pending]);

  const matches = skills.filter((skill) =>
    (!group || skill.group === group) &&
    (!readyOnly || skill.has_context) &&
    `${skill.name} ${skill.group ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()),
  ).sort((first, second) =>
    Number(queued(bySkill.get(second.id)) || second.has_context) - Number(queued(bySkill.get(first.id)) || first.has_context),
  );
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const shown = matches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <ResourceState resource={catalog}>
      {catalog.data && <section aria-labelledby="skill-assessment-heading" className="skill-assessment-workspace">
        <header className="skill-assessment-heading">
          <div>
            <h2 id="skill-assessment-heading">{t("Assessments by skill", "التقييمات حسب المهارة")}</h2>
            <p>{t("Choose a skill and question count. Review the draft and answer key before publishing.", "اختر المهارة وعدد الأسئلة ثم راجع المسودة ومفتاح الإجابة قبل النشر.")}</p>
          </div>
          <button type="button" className="btn btn-outline" onClick={() => { requests.refresh(); catalog.refresh(); }}>{t("Refresh status", "تحديث الحالة")}</button>
        </header>
        {!catalog.data.ai_configured && <Notice error>{t("AI generation is unavailable. Configure the AI service to generate drafts.", "التوليد غير متاح. اضبط خدمة الذكاء الاصطناعي لإنشاء المسودات.")}</Notice>}
        {requests.error && <Notice error>{requests.error}</Notice>}
        <div className="sp-toolbar skill-assessment-filters">
          <label>{t("Find a skill", "البحث عن مهارة")}<input type="search" placeholder={t("Search by skill or group", "ابحث بمهارة أو مجموعة")} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
          <label>{t("Skill group", "مجموعة المهارات")}<select value={group} onChange={(event) => { setGroup(event.target.value); setPage(1); }}>
            <option value="">{t("All groups", "كل المجموعات")}</option>
            {groups.map((name) => <option key={name}>{name}</option>)}
          </select></label>
          <label className="sp-check"><input type="checkbox" checked={readyOnly} onChange={(event) => { setReadyOnly(event.target.checked); setPage(1); }} /> {t("Generation-ready only", "الجاهزة للتوليد فقط")}</label>
        </div>
        <p className="skill-assessment-count" role="status">{matches.length} {t("skills", "مهارات")} · {matches.filter((skill) => skill.has_context).length} {t("with generation-ready content", "بمحتوى جاهز للتوليد")}</p>
        {shown.length > 0 ? <ul className="skill-assessment-grid">
          {shown.map((skill) => {
            const request = bySkill.get(skill.id);
            const state = cardStatus(skill, request);
            const assessmentId = skill.draft_id ?? skill.published_id ?? request?.quiz_id;
            const canGenerate = catalog.data.ai_configured && skill.has_context && !queued(request) && !skill.draft_id;
            const statusTone = queued(request) ? "processing" : state === "Published" || state === "Ready to generate" ? "ready" : state === "Generation failed" ? "failed" : "draft";
            return <li className="skill-assessment-card" key={skill.id}>
              <div className="skill-assessment-card-title">
                <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
                <div><h3>{skill.name}</h3>{skill.group && <p>{skill.group}</p>}</div>
              </div>
              <AdminStatus value={statusTone} label={t(state, arabicStatus[state])} />
              <p>{queued(request) ? t("The draft will appear here when it’s ready.", "ستظهر المسودة هنا عند اكتمالها.")
                : request?.error ?? (!skill.has_context
                  ? skill.ready_lessons_count > 0 ? t("The published transcript needs more content.", "يحتاج النص المنشور لمزيد من المحتوى.")
                    : skill.lessons_count > 0 ? t("This skill needs a published lesson with a finished transcript.", "تحتاج هذه المهارة إلى درس منشور بنص مكتمل.")
                    : t("Add a lesson to this skill to start preparing an assessment.", "أضف درساً لهذه المهارة للبدء بإعداد تقييم.")
                  : `${skill.ready_lessons_count} published ${skill.ready_lessons_count === 1 ? "lesson" : "lessons"} with transcripts`)}</p>
              <div className="skill-assessment-card-actions">
                {assessmentId ? <Link className={skill.draft_id ? "btn btn-primary" : "btn btn-outline"} to={assessmentLink(assessmentId)}>
                  {skill.draft_id ? t("Review draft", "مراجعة المسودة") : t("View assessment", "عرض التقييم")}
                </Link> : !queued(request) && !skill.has_context && <Link className="btn btn-outline" to={`/admin/content?skill_id=${skill.id}`}>
                  {skill.lessons_count > 0 ? t("Open lessons", "فتح الدروس") : t("Manage lessons", "إدارة الدروس")}
                </Link>}
                {canGenerate && <Link className="btn btn-primary" to={`?view=generate&skill=${skill.id}`}>
                  {request?.status === "failed" ? t("Retry generation", "إعادة محاولة التوليد") : t("Generate questions", "توليد الأسئلة")}
                </Link>}
                {skill.draft_id && skill.published_id && <Link to={assessmentLink(skill.published_id)}>{t("View published", "عرض المنشور")}</Link>}
              </div>
            </li>;
          })}
        </ul> : <p className="sp-panel">{t("No skills match these filters.", "لا توجد مهارات تطابق هذه التصفية.")}</p>}
        {pages > 1 && <nav className="skill-assessment-pagination" aria-label={t("Skill cards pagination", "صفحات بطاقات المهارات")}>
          <button type="button" className="btn btn-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t("Previous", "السابق")}</button>
          <span>{t("Page", "الصفحة")} {currentPage} {t("of", "من")} {pages}</span>
          <button type="button" className="btn btn-outline" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{t("Next", "التالي")}</button>
        </nav>}
      </section>}
    </ResourceState>
  );
}
