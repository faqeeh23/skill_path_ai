import { useLanguage } from "../../../hooks/useLanguage.js";
import { ProgressTrack } from "../../../components/ui/WorkspacePrimitives";
import { Link } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { LearnerPageHeader } from "../LearnerWorkspace";

export default function ProgressPage() {
  const { t } = useLanguage();
  const resource = useResource("/api/student/paths");
  const enrollments = resource.data?.enrollments ?? [];
  return (
    <div className="learner-workspace learner-account-page">
      <LearnerPageHeader title={t("Your learning history", "سجلّ تعلّمك")} description={t("Track assigned lessons and review your saved progress.", "تابع دروسك وراجع تقدمك المحفوظ.")}>
        <Link className="btn btn-outline" to="/dashboard/skills">{t("View skill evidence", "عرض تقييم المهارات")}</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        <section className="learner-panel" aria-labelledby="progress-enrollments">
          <header className="learner-panel-heading"><h2 id="progress-enrollments">{t("Your enrollments", "مساراتك المسجّلة")}</h2></header>
          {enrollments.length > 0 ? <ul className="learner-records">
            {enrollments.map((enrollment) => (
              <li className="learner-record" key={enrollment.id}>
                <div>
                  <h3>{enrollment.path.title}</h3>
                  <span className="learner-state" data-state={enrollment.status}>
                    {enrollment.status === "active" ? t("Active", "نشط") : t("Paused", "متوقف مؤقتًا")}
                  </span>
                </div>
                <div className="learner-progress learner-enrollment-meter">
                  {enrollment.lessons_count > 0 ? <>
                    <div className="learner-meter-heading">
                      <span>{t("Assigned lessons completed", "الدروس المكلّف بها التي أكملتها")}</span>
                      <strong>{enrollment.completed_lessons_count} / {enrollment.lessons_count}</strong>
                    </div>
                    <ProgressTrack label={t(`Assigned lessons completed for ${enrollment.path.title}`, `الدروس المكتملة في ${enrollment.path.title}`)} max={enrollment.lessons_count} value={enrollment.completed_lessons_count} />
                  </> : <p className="learner-muted">{t("No published lessons assigned yet.", "لم تُخصّص لك دروس منشورة بعد.")}</p>}
                </div>
                <Link className="btn btn-outline" to={`/dashboard/path?enrollment=${enrollment.id}`}>{t("Open roadmap", "فتح خريطة المسار")}</Link>
              </li>
            ))}
          </ul> : <div className="learner-panel-body">
            <p>{t("Your learning history starts when you choose a path.", "يبدأ سجلّ تعلّمك عند اختيار مسار.")}</p>
            <Link className="btn btn-primary" to="/dashboard/onboarding">{t("Choose your learning goal", "اختر هدفك التعليمي")}</Link>
          </div>}
        </section>
        {enrollments.length > 0 && <p className="learner-evidence-footnote">{t("Lesson completion tracks assigned work. Skill evidence tracks assessed mastery.", "يبيّن إكمال الدروس ما أنجزته من مهام، وتبيّن نتائج الاختبارات مدى إتقانك للمهارات.")}</p>}
      </ResourceState>
    </div>
  );
}
