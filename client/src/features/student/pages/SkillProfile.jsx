import { useLanguage } from "../../../hooks/useLanguage.js";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import { LearnerPageHeader } from "../LearnerWorkspace";

const PAGE_SIZE = 15;
const labels = t => ({
  all: t("All skills", "جميع المهارات"),
  unassessed: t("Not assessed", "لم تُقيّم بعد"),
  below_target: t("Below target", "دون الهدف"),
  mastered: t("Target reached", "تحقق الهدف"),
  recorded: t("Recorded without a target", "مسجّلة دون هدف"),
  optional: t("Optional outcomes", "مخرجات اختيارية"),
});
const percent = (value) => `${Math.round(value * 100)}%`;

function evidenceState(skill) {
  if (skill.mastery_score == null) return "unassessed";
  if (skill.target_mastery == null) return "recorded";
  return Number(skill.mastery_score) >= Number(skill.target_mastery) ? "mastered" : "below_target";
}

function SkillRow({ skill, state }) {
  const { t, language } = useLanguage();
  const mastery = skill.mastery_score == null ? null : Number(skill.mastery_score);
  const target = skill.target_mastery == null ? null : Number(skill.target_mastery);
  return (
    <tr>
      <th scope="row">
        <span className="learner-skill-identity">
          <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
          <span>{skill.name}{skill.is_required === false && <small>{t("Optional outcome", "مخرج اختياري")}</small>}</span>
        </span>
      </th>
      <td><span className="learner-state" data-state={state}>{labels(t)[state]}</span>{mastery != null && <strong className="learner-skill-value">{percent(mastery)}</strong>}</td>
      <td>
        {target == null ? <span className="learner-muted">{t("No target", "لا يوجد هدف")}</span> : <strong>{percent(target)}</strong>}
        {mastery != null && target != null && mastery < target && <small>{Math.round((target - mastery) * 100)} {t("points to go", "نقطة للوصول إلى الهدف")}</small>}
      </td>
      <td><div className="learner-skill-links">
        <Link to={`/dashboard/path?skill=${skill.id}`}>{t("Roadmap", "خريطة المسار")}</Link>
        <Link to={`/dashboard/assessment?skill=${skill.id}`}>{t("View quizzes", "عرض الاختبارات")}</Link>
      </div>
      {skill.updated_at && <small>{t("Updated", "آخر تحديث")} {new Date(skill.updated_at).toLocaleDateString(language, { dateStyle: "medium" })}</small>}
      </td>
    </tr>
  );
}

function SkillEvidence({ skills, focusedSkill, clearFocus }) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const entries = skills.map((skill) => ({ skill, state: evidenceState(skill) }));
  const assessed = entries.filter(({ state }) => state !== "unassessed").length;
  const mastered = entries.filter(({ state }) => state === "mastered").length;
  const query = search.trim().toLowerCase();
  const visible = entries.filter(({ skill, state }) => focusedSkill ? String(skill.id) === focusedSkill
    : (filter === "all" || (filter === "optional" ? skill.is_required === false : state === filter))
      && skill.name.toLowerCase().includes(query));
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const rows = visible.slice(start, start + PAGE_SIZE);

  return (
    <>
      <dl className="learner-evidence-totals">
        <div><dt>{t("Skills assessed", "المهارات المُقيّمة")}</dt><dd>{assessed} <span>/ {skills.length}</span></dd></div>
        <div><dt>{t("Targets reached", "الأهداف المحققة")}</dt><dd>{mastered}</dd></div>
        <div><dt>{t("Awaiting evidence", "بانتظار التقييم")}</dt><dd>{skills.length - assessed}</dd></div>
      </dl>
      <section className="learner-panel learner-evidence" aria-labelledby="skill-evidence-heading">
        <header className="learner-panel-heading">
          <div><h2 id="skill-evidence-heading">{t("Skill records", "سجلّ المهارات")}</h2>
            <p role="status">{rows.length ? t(`Showing ${start + 1}–${start + rows.length} of ${visible.length}`, `عرض ${start + 1}–${start + rows.length} من ${visible.length}`) : t("No results", "لا توجد نتائج")}</p>
          </div>
          {focusedSkill ? <button type="button" className="btn btn-outline" onClick={clearFocus}>{t("Show all skills", "عرض جميع المهارات")}</button> : (
            <div className="learner-toolbar">
              <label className="learner-field">{t("Find a skill", "البحث عن مهارة")}
                <input type="search" placeholder={t("Search by skill name", "ابحث باسم المهارة")} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </label>
              <label className="learner-field">{t("Evidence status", "حالة التقييم")}
                <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
                  {Object.entries(labels(t)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
          )}
        </header>
        {rows.length > 0 ? (
          <div className="learner-table-scroll" role="region" aria-label={t("Skill records table", "جدول سجلّ المهارات")} tabIndex={0}>
            <table className="learner-evidence-table">
              <thead><tr><th scope="col">{t("Skill", "مهارة")}</th><th scope="col">{t("Mastery", "الإتقان")}</th><th scope="col">{t("Target", "الهدف")}</th><th scope="col">{t("Review", "مراجعة")}</th></tr></thead>
              <tbody>{rows.map(({ skill, state }) => <SkillRow key={skill.id} skill={skill} state={state} />)}</tbody>
            </table>
          </div>
        ) : <div className="learner-panel-body">
          <p>{skills.length ? t("No skills match this view.", "لا توجد مهارات مطابقة.") : t("Skill records will appear after you choose a path or take an assessment.", "سيظهر سجلّ المهارات بعد اختيار مسار أو تقديم اختبار.")}</p>
          {!focusedSkill && (search || filter !== "all") && <button type="button" className="btn btn-outline" onClick={() => { setSearch(""); setFilter("all"); setPage(1); }}>{t("Clear filters", "مسح عوامل التصفية")}</button>}
        </div>}
        {pageCount > 1 && <nav className="learner-evidence-pagination" aria-label={t("Skill record pages", "صفحات سجلّ المهارات")}>
          <button type="button" className="btn btn-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t("Previous", "السابق")}</button>
          <span>{t("Page", "صفحة")} {currentPage} {t("of", "من")} {pageCount}</span>
          <button type="button" className="btn btn-outline" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>{t("Next", "التالي")}</button>
        </nav>}
      </section>
      <p className="learner-evidence-footnote">{t("Mastery is calculated from assessments. A skill without evidence has no score yet.", "يُحتسب الإتقان من نتائج الاختبارات. لا توجد درجة للمهارة قبل تقييمها.")}</p>
    </>
  );
}

export default function SkillProfile() {
  const { t } = useLanguage();
  const resource = useResource("/api/student/skills");
  const [params, setParams] = useSearchParams();
  const focusedSkill = params.get("skill");

  return (
    <div className="learner-workspace">
      <LearnerPageHeader title={t("Your skill evidence", "تقييم مهاراتك")} description={resource.data?.path?.title}>
        <Link className="btn btn-outline" to="/dashboard/path">{t("Open roadmap", "فتح خريطة المسار")}</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        {resource.data && <SkillEvidence key={focusedSkill ?? "all"} skills={resource.data.skills ?? []} focusedSkill={focusedSkill} clearFocus={() => {
          setParams((current) => { const next = new URLSearchParams(current); next.delete("skill"); return next; });
        }} />}
      </ResourceState>
    </div>
  );
}
