import { useLanguage } from "../../../hooks/useLanguage.js";
import { useEffect, useRef } from "react";
import { Link, Navigate } from "react-router";
import { Ring } from "../../../components/ui/WorkspacePrimitives";
import { useResource } from "../../learning/hooks/useResource";
import { learningStep } from "../learningStep";

const percent = (value, t) =>
  value == null ? t("Not assessed", "لم تُقيّم بعد") : `${Math.round(value * 100)}%`;

export default function AssessmentResults({ result, onBack, attempt = {} }) {
  const resource = useResource("/api/student/journey");
  return <ResultSummary result={result} onBack={onBack} attempt={attempt} resource={resource} />;
}

export function ResultSummary({ result, onBack, attempt, resource }) {
  const { t } = useLanguage();
  const placement = attempt.purpose === "placement";
  const graded = !placement && typeof result.passed === "boolean";
  // Never round a score up to a threshold the learner did not reach.
  const scorePercent = graded && result.total > 0
    ? Math.floor(result.earned * 1000 / result.total) / 10
    : Math.round(result.score * 100);
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  const next = resource.data?.enrollment_id === attempt.enrollment_id ? resource.data?.journey : null;
  const step = next && learningStep(next, null, t);
  if (placement && step?.isLesson && !attempt.submitted_at && next.placement_attempt_id === attempt.id) {
    return <Navigate replace to={step.href} state={{
      placementAttemptId: attempt.id, expired: result.expired, placementScore: result.score,
    }} />;
  }

  return (
    <section className="learning-section assessment-results">
      <header className="quiz-score">
        {result.score != null && <Ring value={scorePercent} />}
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {result.expired ? t("Time’s up — quiz submitted", "انتهى الوقت وتم تسليم الاختبار") : placement ? t("Placement completed", "اكتمل تحديد المستوى") : t("Quiz completed", "اكتمل الاختبار")}
          </h1>
          <p>{attempt.title && <strong>{attempt.title} · </strong>}{result.earned} {t("of", "من")} {result.total} {t("points", "نقطة")}</p>
          {graded && <p><strong>{result.passed ? t("Passed", "ناجح") : t("Below the passing score", "أقل من درجة النجاح")}</strong> {t("· Passing score", "· درجة النجاح")} {result.passing_score}%</p>}
          {result.expired && <p>{t("Only answers saved before time ran out were scored. This attempt counts toward your limit.", "قُيّمت فقط الإجابات المحفوظة قبل انتهاء الوقت. تُحتسب هذه المحاولة ضمن الحد المتاح.")}</p>}
        </div>
      </header>

      {resource.loading && <p role="status">{t("Finding your next step…", "جارٍ تحديد خطوتك التالية…")}</p>}
      {resource.error && <p role="alert">{t("Your score is saved.", "حُفظت درجتك.")} <button className="btn btn-outline" onClick={resource.refresh}>{t("Retry loading your plan", "إعادة تحميل الخطة")}</button></p>}
      {step && (
        <div className="learner-next-step">
          <div>
            <h2>{step.isLesson ? `${t("Next lesson", "الدرس التالي")} · ${step.title}` : step.title}</h2>
            <p>{next.step === "missing_curriculum" ? t(next.detail, step.detail) : step.detail}</p>
          </div>
          {step.href && <Link className="btn btn-primary" to={step.href}>{step.action}</Link>}
        </div>
      )}

      {result.skill_changes?.length > 0 && (
        <section aria-labelledby="quiz-skills-heading">
          <h2 id="quiz-skills-heading">{t("How your skills changed", "كيف تغيّر مستوى مهاراتك؟")}</h2>
          <p>{t("Your skill level combines this quiz with earlier results.", "يجمع مستوى المهارة بين نتائج هذا الاختبار والنتائج السابقة.")}</p>
          <ul className="quiz-skills">
            {result.skill_changes.map((skill) => {
              const gained = skill.target != null && (skill.previous ?? 0) < skill.target && skill.mastery_after >= skill.target;
              return (
                <li key={skill.skill_id}>
                  <div>
                    <strong>{skill.name ?? `${t("Skill", "مهارة")} ${skill.skill_id}`}</strong>
                    {gained && <span className="gainedTile">{t("Target reached", "تحقق الهدف")}</span>}
                  </div>
                  <dl>
                    <div><dt>{t("This quiz", "هذا الاختبار")}</dt><dd>{percent(skill.measured, t)}</dd></div>
                    <div><dt>{t("Previous level", "المستوى السابق")}</dt><dd>{percent(skill.previous, t)}</dd></div>
                    <div><dt>{t("Updated level", "المستوى الحالي")}</dt><dd>{percent(skill.mastery_after, t)}</dd></div>
                    <div><dt>{t("Target", "الهدف")}</dt><dd>{skill.target == null ? t("None", "لا يوجد") : percent(skill.target, t)}
                      {skill.gap_after > 0 && ` · ${Math.round(skill.gap_after * 100)} ${t("points to go", "نقطة للوصول إلى الهدف")}`}</dd></div>
                  </dl>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <div className="sp-actions">
        <button className="btn btn-outline" onClick={onBack}>{t("Back to quizzes", "العودة إلى الاختبارات")}</button>
        {step?.href !== "/dashboard/path" && <Link to="/dashboard/path">{t("My learning path", "مساري التعليمي")}</Link>}
        {step?.href !== "/dashboard/skills" && <Link to="/dashboard/skills">{t("View skills", "عرض المهارات")}</Link>}
      </div>
    </section>
  );
}
