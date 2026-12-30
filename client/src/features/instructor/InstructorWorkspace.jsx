import { useLanguage } from "../../hooks/useLanguage";
import { WorkspaceSummary, LessonDistribution } from "../../components/ui/OverviewFeature";
import { lazy, Suspense } from "react";
import { Link, useLocation } from "react-router";
import { Header, Icon } from "../../components/ui/SharedUi";
import LoadingScreen from "../../components/ui/LoadingScreen";
import { faAngleRight, faPlus } from "@fortawesome/free-solid-svg-icons";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";

const InstructorLessons = lazy(() => import("./Lessons"));
const InstructorQuizzes = lazy(() => import("./Quizzes"));
const InstructorRecords = lazy(() => import("./Records"));

const getTasks = (t) => [
  { key: "failed", label: t("Video processing failed", "تعذّرت معالجة الفيديو"), action: t("Review failures", "مراجعة الأخطاء"), to: "/instructor/resources?filter=failed" },
  { key: "ready_to_publish", label: t("Lessons ready for admin review", "دروس جاهزة لمراجعة الإدارة"), action: t("Review transcripts", "مراجعة النصوص"), to: "/instructor/lessons?filter=ready" },
  { key: "pending_reviews", label: t("Project ideas awaiting review", "أفكار مشاريع بانتظار المراجعة"), action: t("Review ideas", "مراجعة الأفكار"), to: "/instructor/projects?filter=proposed" },
  { key: "draft_quizzes", label: t("Assessment drafts", "مسودات التقييمات"), action: t("Review assessments", "مراجعة التقييمات"), to: "/instructor/quizzes?filter=draft" },
];

function Overview() {
  const { t } = useLanguage();
  const resource = useResource("/api/instructor/overview", 15000);
  const data = resource.data;
  const pending = data ? getTasks(t).filter(({ key }) => data[key] > 0) : [];
  return (
    <>
      <Header title={t("Teaching overview", "نظرة عامة على التدريس")} action={
        <Link className="btn btn-ghost instructor-icon-action" to="/instructor/lessons?new=1">
          <Icon icon={faPlus} /> {t("New lesson", "درس جديد")}
        </Link>
      }>
        {t("See what needs your attention and pick up where you left off.", "راجع المهام التي تحتاج إلى متابعتك وتابع عملك من حيث توقفت.")}
      </Header>
      <ResourceState resource={resource}>
        {data && (
          <>
            <div className="instructor-metrics" aria-label={t("Lesson counts", "إحصاءات الدروس")}>
              <Link to="/instructor/lessons"><span>{t("All lessons", "كل الدروس")}</span><strong>{data.lessons}</strong></Link>
              <Link to="/instructor/lessons?filter=published"><span>{t("Published", "منشور")}</span><strong>{data.published}</strong></Link>
              <Link to="/instructor/resources?filter=processing"><span>{t("Processing videos", "فيديوهات قيد المعالجة")}</span><strong>{data.processing}</strong></Link>
            </div>
            <WorkspaceSummary label={t("Course studio", "استوديو الدورات")}
              title={pending.length ? pending[0].label : t("Your lesson library", "مكتبة دروسك")}
              description={pending.length ? data[pending[0].key] + t(" awaiting your attention.", " بانتظار متابعتك.") : t("Create a lesson or review your published material.", "أنشئ درساً أو راجع المحتوى المنشور.")}
              to={pending[0]?.to ?? "/instructor/lessons?new=1"} action={pending[0]?.action ?? t("New lesson", "درس جديد")}>
              <LessonDistribution total={data.lessons} rows={[
                [t("Published", "منشور"), data.published, "/instructor/lessons?filter=published"],
                [t("Unpublished", "غير منشور"), data.lessons - data.published],
              ]} />
            </WorkspaceSummary>
            <div className="instructor-overview">
              <section className="instructor-list" aria-labelledby="instructor-tasks">
                <div className="instructor-list-heading">
                  <h2 id="instructor-tasks">{t("Needs attention", "يحتاج إلى متابعة")}</h2>
                  {pending.length > 0 && <span>{pending.reduce((count, task) => count + data[task.key], 0)} {t("items", "عنصر")}</span>}
                </div>
                {pending.map(({ key, label, action, to }) => (
                  <Link className="instructor-row instructor-task" to={to} key={key}>
                    <strong className="instructor-task-count" data-task={key}>{data[key]}</strong>
                    <div><strong>{label}</strong><span>{action}</span></div>
                    <Icon icon={faAngleRight} />
                  </Link>
                ))}
                {pending.length === 0 && (
                  <div className="instructor-empty">
                    <h3>{data.lessons ? t("You’re caught up", "أنجزت كل المهام") : t("Start with a lesson", "ابدأ بإنشاء درس")}</h3>
                    <p>{data.lessons ? t("New items will appear here when they need your review.", "ستظهر هنا المهام الجديدة التي تتطلب مراجعتك.") : t("Save a lesson draft with a video to start preparing its transcript.", "احفظ مسودة درس تتضمن فيديو لبدء إعداد النص.")}</p>
                  </div>
                )}
              </section>
              <section className="instructor-list" aria-labelledby="instructor-shortcuts">
                <div className="instructor-list-heading"><h2 id="instructor-shortcuts">{t("Quick links", "روابط سريعة")}</h2></div>
                <Link className="instructor-row instructor-shortcut" to="/instructor/quizzes?generate=1">{t("Generate an assessment", "إنشاء تقييم")} <Icon icon={faAngleRight} /></Link>
                <Link className="instructor-row instructor-shortcut" to="/instructor/students">{t("View learner progress", "عرض تقدّم المتعلّمين")} <Icon icon={faAngleRight} /></Link>
                <Link className="instructor-row instructor-shortcut" to="/instructor/paths">{t("Browse learning paths", "تصفّح مسارات التعلّم")} <Icon icon={faAngleRight} /></Link>
              </section>
            </div>
          </>
        )}
      </ResourceState>
    </>
  );
}

export default function InstructorWorkspace() {
  const section = useLocation().pathname.split("/")[2] ?? "";
  if (!section) return <Overview />;
  return (
    <Suspense fallback={<LoadingScreen />}>
      {section === "lessons" || section === "resources" ? (
        <InstructorLessons key={section} resourcesOnly={section === "resources"} />
      ) : section === "quizzes" ? (
        <InstructorQuizzes />
      ) : (
        <InstructorRecords key={section} section={section} />
      )}
    </Suspense>
  );
}
