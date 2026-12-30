import { useLanguage } from "../../../hooks/useLanguage.js";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";

import { LearnerPageHeader } from "../LearnerWorkspace";
import AssessmentAttempt from "../components/AssessmentAttempt";
import "./AssessmentAttempt.css";

function Resume({ id, onBack }) {
  const { t } = useLanguage();
  const resource = useResource(`/api/student/assessment-attempts/${id}`);
  return (
    <>
      {resource.error && <button className="btn btn-outline" onClick={onBack}>{t("Back to quizzes", "العودة إلى الاختبارات")}</button>}
      <ResourceState resource={resource}>
        {resource.data && (
          <AssessmentAttempt
            key={resource.data.id}
            initial={resource.data}
            onBack={onBack}
          />
        )}
      </ResourceState>
    </>
  );
}
export default function AssessmentPage() {
  const [params, setParams] = useSearchParams();
  const attemptId = params.get("attempt");
  if (attemptId && /^[1-9]\d*$/.test(attemptId)) return <Resume id={attemptId} onBack={() => setParams({}, { replace: true })} />;
  return <AssessmentCatalog params={params} setParams={setParams} />;
}

function AssessmentCatalog({ params, setParams }) {
  const { t } = useLanguage();
  const resource = useResource("/api/student/assessments");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  async function start(quiz) {
    setBusy(quiz.id);
    setError(null);
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `/api/student/assessments/${quiz.id}/attempts`,
      );
      setParams({ attempt: String(data.id) });
    } catch (failure) {
      const data = failure.response?.data;
      setError({
        quizId: quiz.id,
        message: data?.message ?? t("Unable to open this quiz. Try again.", "تعذّر فتح الاختبار. حاول مجددًا."),
        needsLesson: data?.reason === "checkpoint_locked",
        needsPlan: ["trial_available", "subscription_required"].includes(data?.reason),
      });
    } finally {
      setBusy(null);
    }
  }
  function back() {
    setError(null);
    setParams({});
  }
  const attempts = resource.data?.attempts ?? [];
  const journey = resource.data?.journey;
  const requiresPlacement = ["placement", "missing_placement"].includes(journey?.step);
  const filtered = params.has("quiz") || params.has("skill");
  const quizzes = (resource.data?.quizzes ?? []).filter(
    (q) =>
      (!params.get("quiz") || String(q.id) === params.get("quiz")) &&
      (!params.get("skill") ||
        q.purpose === "placement" ||
        String(q.skill_id) === params.get("skill")),
  ).sort((a, b) => priority(a) - priority(b));

  function priority(quiz) {
    if (attempts.some((attempt) => attempt.quiz_id === quiz.id && attempt.resumable)) return 0;
    return quiz.id === journey.quiz_id ? 1 : 2;
  }

  return (
    <div className="learner-workspace learner-account-page">
      <LearnerPageHeader title={t("Quizzes", "الاختبارات")} description={requiresPlacement
        ? t("Take the placement quiz first so we can choose lessons for your skill level.", "ابدأ باختبار تحديد المستوى لنختار دروسًا تناسب مهاراتك.")
        : t("Use skill quizzes to check your understanding and find out what to practice next.", "استخدم اختبارات المهارات لتقييم فهمك وتحديد ما يحتاج إلى تدريب.")}>
        <Link className="btn btn-outline" to="/dashboard/path">{t("My learning path", "مساري التعليمي")}</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        {journey?.step === "select_path" ? (
          <section className="learner-panel learner-panel-body">
            <h2>{t(journey.title, "اختر مسارًا تعليميًا")}</h2>
            <p>{t("Choose a path to see its quizzes.", "اختر مسارًا لعرض اختباراته.")}</p>
            <Link className="btn btn-primary" to={journey.href}>{t("Explore learning paths", "استكشاف المسارات التعليمية")}</Link>
          </section>
        ) : <>
        {journey?.step === "missing_placement" && <p className="learner-inline-note"><strong>{t("The placement quiz isn’t available yet.", "اختبار تحديد المستوى غير متاح بعد.")}</strong> {t("Check back later or review past attempts below.", "عد لاحقًا أو راجع المحاولات السابقة أدناه.")}</p>}
        {journey?.step === "placement" && !quizzes.some((quiz) => quiz.id === journey.quiz_id) &&
          <p className="learner-inline-note">{t("Complete placement to unlock skill quizzes.", "أكمل تحديد المستوى لفتح اختبارات المهارات.")} <Link to={journey.href}>{t("View placement quiz", "عرض اختبار تحديد المستوى")}</Link></p>}
        <section className="learner-panel" aria-labelledby="assessment-catalog-heading">
          <header className="learner-panel-heading">
            <h2 id="assessment-catalog-heading">{params.has("quiz") ? t("Quiz details", "تفاصيل الاختبار") : filtered ? t("Quizzes for this skill", "اختبارات هذه المهارة") : t("Quizzes for your path", "اختبارات مسارك")}</h2>
            {filtered && <button type="button" className="btn btn-outline" onClick={back}>{t("Show all quizzes", "عرض كل الاختبارات")}</button>}
          </header>
          {quizzes.length > 0 && <p className="quiz-timing-note">
            <strong>{t("The timer starts when you select Start or Retake.", "يبدأ المؤقت عند بدء الاختبار أو إعادته.")}</strong> {t("Leaving won’t pause it. When time runs out, saved answers are scored and unanswered questions count as incorrect.", "لن يتوقف عند المغادرة. عند انتهاء الوقت نقيّم الإجابات المحفوظة ونحسب الأسئلة دون إجابة ضمن الأخطاء.")}
          </p>}
          {quizzes.length ? <ul className="learner-records">
            {quizzes.map((quiz) => {
              const resumable = attempts.find((attempt) => attempt.quiz_id === quiz.id && attempt.resumable);
              const latest = attempts.find((attempt) => attempt.quiz_id === quiz.id);
              const capped = quiz.max_attempts > 0 && quiz.attempts_used >= quiz.max_attempts;
              const locked = quiz.purpose !== "placement" && requiresPlacement;
              const notice = capped ? t("Attempt limit reached", "استنفدت المحاولات المتاحة") : locked ? t("Complete placement first", "أكمل تحديد المستوى أولًا") : quiz.questions_count === 0 ? t("No questions available yet", "لا توجد أسئلة متاحة بعد") : null;
              const recommended = quiz.id === journey.quiz_id;
              const placement = quiz.purpose === "placement";
              return <li className="learner-record learner-assessment-record" key={quiz.id} data-priority={Boolean(resumable || recommended)}>
                <div>
                  <h3>{quiz.title}</h3>
                  <p>{placement ? t("Placement quiz", "اختبار تحديد المستوى") : t("Skill quiz", "اختبار مهارة")}{resumable ? " " + t("· In progress", "· جارٍ") : recommended && !notice ? " " + t("· Recommended next", "· الخطوة المقترحة") : ""}</p>
                </div>
                <div className="learner-assessment-meta">
                  <span>{quiz.time_limit_minutes ?? 10} {t("min limit", "دقيقة كحد أقصى")}</span>
                  {!placement && quiz.passing_score != null && <span>{t("Passing score", "درجة النجاح")} {quiz.passing_score}%</span>}
                  {!resumable && quiz.questions_count > 0 && <span>{placement && t("Up to", "حتى") + " "}{quiz.questions_count} {t(quiz.questions_count === 1 ? "question" : "questions", quiz.questions_count >= 3 && quiz.questions_count <= 10 ? "أسئلة" : "سؤالًا")}</span>}
                  {quiz.max_attempts > 0 && <span>{quiz.attempts_used} / {quiz.max_attempts} {t("attempts used", "محاولات مستخدمة")}</span>}
                </div>
                <div className="learner-record-action">
                  {resumable ? <Link className="btn btn-primary" to={`/dashboard/assessment?attempt=${resumable.id}`}>{t("Resume quiz", "متابعة الاختبار")}</Link>
                    : notice ? <>
                      <span className="learner-muted">{notice}</span>
                      {latest && <Link to={`/dashboard/assessment?attempt=${latest.id}`}>{latest.submitted_at ? t("Review last result", "مراجعة آخر نتيجة") : t("Open last attempt", "فتح آخر محاولة")}</Link>}
                    </> : <button type="button" className={recommended || quizzes.length === 1 ? "btn btn-primary" : "btn btn-outline"} disabled={busy !== null} onClick={() => start(quiz)}>
                      {busy === quiz.id ? t("Opening…", "جارٍ الفتح…") : placement ? t("Start placement quiz", "بدء اختبار تحديد المستوى") : quiz.attempts_used ? t("Retake quiz", "إعادة الاختبار") : t("Start quiz", "بدء الاختبار")}
                    </button>}
                </div>
                {error?.quizId === quiz.id && <div className="quiz-start-error">
                  <Notice error>{error.needsLesson ? t("Unlock a lesson for this skill before taking the quiz.", "افتح درسًا لهذه المهارة قبل تقديم الاختبار.") : error.message}</Notice>
                  {error.needsLesson && <Link to={`/dashboard/path?skill=${quiz.skill_id}`}>{t("Find a lesson for this skill", "العثور على درس لهذه المهارة")}</Link>}
                  {error.needsPlan && <Link to="/dashboard/billing">{t("Review learning access", "مراجعة صلاحيات التعلّم")}</Link>}
                </div>}
              </li>;
            })}
          </ul> : <div className="learner-panel-body">
            <p>{filtered ? t("No quizzes match this selection.", "لا توجد اختبارات تطابق هذا التحديد.") : t("There are no quizzes available for this path yet.", "لا توجد اختبارات متاحة لهذا المسار بعد.")}</p>
            {journey?.lesson_id && <Link to={journey.href}>{t("Continue to", "متابعة إلى")} {journey.lesson_title}</Link>}
          </div>}
        </section>

        <section className="learner-panel" aria-labelledby="assessment-history-heading">
          <header className="learner-panel-heading"><h2 id="assessment-history-heading">{t("Recent attempts", "آخر المحاولات")}</h2>
            {journey?.placement_attempt_id && <Link to={`/dashboard/assessment?attempt=${journey.placement_attempt_id}`}>{t("Review placement result", "مراجعة نتيجة تحديد المستوى")}</Link>}
          </header>
          {attempts.length > 0 ? <ul className="learner-records">
            {attempts.map((attempt) => (
              <li className="learner-record learner-assessment-record" key={attempt.id}>
                <h3>{attempt.title}</h3>
                <span className="learner-state" data-state={attempt.submitted_at ? "submitted" : attempt.resumable ? "in_progress" : "expired"}>
                  {attempt.submitted_at ? t("Submitted", "تم التسليم") : attempt.resumable ? t("In progress", "جارٍ") : t("Time expired", "انتهى الوقت")}
                </span>
                <Link className="btn btn-outline" to={`/dashboard/assessment?attempt=${attempt.id}`}>
                  {attempt.submitted_at ? t("Review result", "مراجعة النتيجة") : attempt.resumable ? t("Resume attempt", "متابعة المحاولة") : t("View result", "عرض النتيجة")}
                </Link>
              </li>
            ))}
          </ul> : <p className="learner-panel-body learner-muted">{t("Your results will appear here after your first quiz.", "ستظهر نتائجك هنا بعد أول اختبار.")}</p>}
        </section>
        </>}
      </ResourceState>
    </div>
  );
}
