import { useLanguage } from "../../../hooks/useLanguage.js";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { activateStudentPath, pathActivationError } from "../../services/catalogService";
import { Confirm, Icon } from "../../../components/ui/SharedUi";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import { lessonReason } from "../learningStep";
import RoadmapBoard from "../components/RoadmapBoard";
import PathActivationFeedback from "../components/PathActivationFeedback";
import { LearnerNextStep, LearnerPageHeader } from "../LearnerWorkspace";

function RoadmapOutcome({ skill, active, expanded }) {
  const { t } = useLanguage();
  const outcomeLabels = { unassessed: t("Not assessed", "لم تُقيّم بعد"), mastered: t("Target reached", "تحقق الهدف"), below_target: t("Below target", "دون الهدف") };
  return (
    <li>
      <details className="learner-outcome" open={expanded || undefined}>
        <summary>
          <Icon icon={faChevronRight} />
          <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
          <strong>{skill.name}</strong>
          <span className="learner-state" data-state={skill.state}>{outcomeLabels[skill.state]}</span>
        </summary>
        <div className="learner-outcome-body">
          <p>{skill.required ? t("Required outcome", "مخرج تعلّم مطلوب") : t("Optional outcome", "مخرج تعلّم اختياري")}
            {skill.mastery != null && ` · ${Math.round(skill.mastery * 100)}% ${t("mastery", "إتقان")}`}
            {skill.gap > 0 && ` · ${Math.round(skill.gap * 100)} ${t("points below target", "نقطة للوصول إلى الهدف")}`}
          </p>
          {skill.prerequisites.length > 0 && <p>{t("Prerequisites ·", "المتطلبات السابقة ·")} {skill.prerequisites.map((item) => item.name).join(", ")}</p>}
          {skill.lessons.length > 0 ? (
            <ul className="learner-outcome-lessons">
              {skill.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <div>
                    <strong>{lesson.title}</strong>
                    <p>{lesson.completed_at ? t("Completed", "مكتمل") : lesson.optional_review ? t("Optional review", "مراجعة اختيارية") : lesson.source === "remedial" ? t("Checkpoint practice", "تدريب بعد الاختبار") : t("Upcoming", "قادم")}{lesson.difficulty && ` · ${t(lesson.difficulty, {beginner: "مبتدئ", intermediate: "متوسط", advanced: "متقدم"}[lesson.difficulty])}`}</p>
                    {lesson.reason && <p>{lessonReason(lesson.reason, t)}</p>}
                    {lesson.access && !lesson.access.allowed && <p>{lesson.access.can_unlock ? t(`${lesson.access.remaining} trial unlocks left`, `دروس متاحة في الفترة التجريبية ${lesson.access.remaining}`) : t("Subscription access required", "يلزم اشتراك")}</p>}
                  </div>
                  {active && <Link to={`/dashboard/lessons/${lesson.id}`}>{lesson.completed_at || lesson.optional_review ? t("Review lesson", "مراجعة الدرس") : t("Open lesson", "فتح الدرس")}</Link>}
                </li>
              ))}
            </ul>
          ) : <p>{skill.state === "mastered" ? t("No required lesson for this outcome.", "لا يوجد درس مطلوب لهذا المخرج.") : t("No ready lesson is assigned yet. Check prerequisites or available content.", "لم يُخصّص درس جاهز بعد. راجع المتطلبات السابقة أو المحتوى المتاح.")}</p>}
          {active && <Link to={`/dashboard/assessment?skill=${skill.id}`}>{t("View quizzes for this skill", "عرض اختبارات هذه المهارة")}</Link>}
        </div>
      </details>
    </li>
  );
}

export default function LearningPaths() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const enrollment = params.get("enrollment");
  const selectedSkill = params.get("skill");
  const resource = useResource(`/api/student/paths${enrollment ? `?enrollment_id=${encodeURIComponent(enrollment)}` : ""}`);
  const [view, setView] = useState("list");
  const [search, setSearch] = useState("");
  const [switchTo, setSwitchTo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const data = resource.data;
  const focus = data?.enrollments.find((item) => item.id === data.focus_enrollment_id);
  const outcomes = data?.roadmap ?? [];
  const nextSkill = outcomes.find((skill) => skill.lessons.some((lesson) => lesson.id === data.journey?.lesson_id));
  const query = search.trim().toLowerCase();
  const visible = outcomes.filter((skill) => selectedSkill ? String(skill.id) === selectedSkill : `${skill.name} ${skill.stage}`.toLowerCase().includes(query));
  const stages = new Map();
  for (const skill of visible) {
    if (!stages.has(skill.stage)) stages.set(skill.stage, []);
    stages.get(skill.stage).push(skill);
  }

  async function resume() {
    setBusy(true);
    setError(null);
    try {
      await activateStudentPath(switchTo.path.slug);
      setSwitchTo(null);
      resource.refresh();
    } catch (failure) {
      setError(pathActivationError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="learner-workspace">
      <LearnerPageHeader title={t("My learning path", "مساري التعليمي")} description={t("Open a skill to watch its lessons or find a quiz.", "افتح مهارة لمشاهدة دروسها أو العثور على اختبار.")}>
        <Link className="btn btn-outline" to="/dashboard/explore">{t("Explore paths", "استكشاف المسارات")}</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        {data && !focus && (
          <section className="learner-panel learner-panel-body">
            <h2>{t("Choose a learning path", "اختر مسارًا تعليميًا")}</h2>
            <p>{t("A path gives you a roadmap of the skills you’ll work toward.", "يوضّح المسار المهارات التي ستتعلّمها.")}</p>
            <Link className="btn btn-primary" to="/dashboard/onboarding">{t("Choose your goal", "اختر هدفك")}</Link>
          </section>
        )}
        {focus && <>
          <div className="learner-path-heading">
            <div>
              <div className="learner-path-context">
                <span>{focus.path.career_goal?.name}</span>
                <span className="learner-state" data-state={focus.status}>{focus.status === "active" ? t("Active path", "مسار نشط") : t("Paused path", "مسار متوقف مؤقتًا")}</span>
              </div>
              <h2>{focus.path.title}</h2>
            </div>
            {focus.status === "paused" && data.enrollments.some((item) => item.status === "active") &&
              <Link className="btn btn-outline" to="/dashboard/path">{t("Back to my learning path", "العودة إلى مساري التعليمي")}</Link>}
            {focus.status === "paused" && focus.path.is_active && focus.id === data.enrollments[0].id && !data.enrollments.some((item) => item.status === "active") && (
              <button type="button" className="btn btn-primary" onClick={() => { setError(null); setSwitchTo(focus); }}>{t("Resume this path", "متابعة هذا المسار")}</button>
            )}
          </div>
          {data.journey && focus.status === "active" && <LearnerNextStep journey={data.journey} onRoadmap headingId="roadmap-next-step" />}
          <section className="learner-roadmap" aria-labelledby="roadmap-outcomes">
            <div className="learner-panel-heading learner-roadmap-heading">
              <div><h2 id="roadmap-outcomes">{t("Learning outcomes", "مخرجات التعلّم")}</h2><p role="status">{visible.length} {t("of", "من")} {outcomes.length} {t("outcomes", "مخرجات")}</p></div>
              <div className="learner-toolbar">
                {selectedSkill ? <button className="btn btn-outline" type="button" onClick={() => {
                  setSearch("");
                  setParams((current) => { const next = new URLSearchParams(current); next.delete("skill"); return next; });
                }}>{t("Show all outcomes", "عرض كل المخرجات")}</button> : <label className="learner-field">{t("Find an outcome", "البحث عن مخرج تعلّم")}
                  <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Search skills or stages", "ابحث عن مهارة أو مرحلة")} />
                </label>}
                <div className="learner-view-switch" role="group" aria-label={t("Roadmap view", "عرض خريطة المسار")}>
                  {["list", "map"].map((mode) => <button type="button" key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}>{mode === "list" ? t("List", "قائمة") : t("Map", "خريطة")}</button>)}
                </div>
              </div>
            </div>
            {view === "map" ? <RoadmapBoard stages={stages}
              renderSkill={skill => <RoadmapOutcome skill={skill} active={focus.status === "active"} expanded />} />
              : <div className="learner-stages" data-view={view}>
              {[...stages].map(([stage, skills], index) => (
                <details key={stage} className="learner-stage" open={Boolean(query || selectedSkill) || (nextSkill ? stage === nextSkill.stage : index === 0)}>
                  <summary>
                    <Icon icon={faChevronRight} />
                    <strong>{stage === "Learning outcomes" ? t(stage, "مخرجات التعلّم") : stage}</strong>
                    <span>{skills.length} {t("outcomes", "مخرجات")}</span>
                  </summary>
                  <ul>
                    {skills.map((skill) => <RoadmapOutcome key={skill.id} skill={skill} active={focus.status === "active"} expanded={Boolean(selectedSkill) || skill === nextSkill} />)}
                  </ul>
                </details>
              ))}
            </div>}
            {!visible.length && <p className="learner-panel-body learner-muted">{outcomes.length ? t("No matching outcomes. Try another search.", "لا توجد نتائج مطابقة. جرّب بحثًا آخر.") : t("This path has no outcomes yet.", "لم تُضف مخرجات لهذا المسار بعد.")}</p>}
          </section>
        </>}
      </ResourceState>
      {switchTo && (
        <Confirm title={t(`Resume ${switchTo.path.title}?`, `هل تريد متابعة ${switchTo.path.title}؟`)} label={t("Resume path", "متابعة المسار")} busy={busy} onConfirm={resume} onCancel={() => setSwitchTo(null)}>
          <p>{t("Continue your selected learning path with your saved progress.", "تابع مسارك المحدد من حيث توقفت.")}</p>
          <PathActivationFeedback error={error} />
        </Confirm>
      )}
    </div>
  );
}
