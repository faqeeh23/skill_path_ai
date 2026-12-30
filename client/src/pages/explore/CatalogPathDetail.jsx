import { useLanguage } from "../../hooks/useLanguage";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { faArrowDown, faArrowLeft, faDiagramProject, faListCheck } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Empty, Icon, Notice } from "../../components/ui/SharedUi";
import PathTechnologyMarks from "../../components/ui/PathTechnologyMarks";
import { activateStudentPath, getCatalogPath, pathActivationError } from "../../features/services/catalogService";
import PathActivationFeedback from "../../features/student/components/PathActivationFeedback";
import { useAuth } from "../../hooks/useAuth";
import PathRoadmap from "./PathRoadmap";
import { roadmapModules } from "./pathPresentation";
import "./CatalogPathDetail.css";

export default function CatalogPathDetail({ dashboard, firstPath = false }) {
  const { t } = useLanguage();
  const { pathId } = useParams();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const current = result?.id === pathId && result.attempt === attempt ? result : null;
  const base = firstPath ? "/choose-path" : dashboard ? "/dashboard/explore" : "/paths";
  const { user, loading } = useAuth();

  useEffect(() => {
    const controller = new AbortController();
    getCatalogPath(pathId, controller.signal)
      .then((path) => { if (!controller.signal.aborted) setResult({ id: pathId, attempt, path }); })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ id: pathId, attempt, status: error.response?.status ?? 500 });
      });
    return () => controller.abort();
  }, [pathId, attempt]);

  if (!current) return <div className={dashboard ? "" : "sp-public"}><p role="status">{t("Loading learning path…", "جارٍ تحميل المسار…")}</p></div>;
  if (current.status === 404) return <div className={dashboard ? "" : "sp-public"}>
    <Empty title={t("Path not found", "المسار غير موجود")} to={base} label={t("Browse learning paths", "تصفح المسارات")}>{t("Choose an available path from the catalog.", "اختر مسارًا متاحًا من الفهرس.")}</Empty>
  </div>;
  if (!current.path) return <div className={dashboard ? "" : "sp-public"}>
    <Notice error>{t("Unable to load this learning path.", "تعذّر تحميل هذا المسار.")}</Notice>
    <button className="btn btn-outline" onClick={() => setAttempt(attempt + 1)}>{t("Try again", "حاول مجددًا")}</button>
  </div>;

  const { path } = current;
  const modules = roadmapModules(path);
  const hasSequence = Boolean(path.curriculum?.length);
  const groupLabel = hasSequence ? "module" : "skill group";
  const canChoose = dashboard || firstPath || (!loading && (!user || user.role === "student"));

  return <div className={`path-detail${dashboard ? " path-detail--dashboard" : ""}`}>
    <Link className="path-detail-back" to={base}><Icon icon={faArrowLeft} /> {t("All learning paths", "جميع المسارات")}</Link>
    <header className="path-detail-hero">
      <div className="path-detail-intro">
        <div className="path-detail-goal">
          <PathTechnologyMarks path={path} size="xs" />
          <span>{path.career_goal?.name}</span>
        </div>
        <h1>{path.title}</h1>
        {path.description && <p className="path-detail-description" dir="auto">{path.description}</p>}

      </div>
      {(path.coverage || canChoose) && <div className="path-detail-action-area">
        {path.coverage && <PathAvailability coverage={path.coverage} />}
        {firstPath ? <JoinPath key={path.slug} slug={path.slug} title={path.title} />
        : dashboard ? <div className="path-detail-actions">
          <Link className="btn btn-primary" to="/dashboard/path">{t("Open my learning path", "افتح مساري")}</Link>
          <p className="path-detail-enrollment-note">{t("You can preview other curricula. Your chosen path stays the same.", "يمكنك معاينة مناهج أخرى مع الاحتفاظ بمسارك الحالي.")}</p>
        </div> : canChoose && (
          <div className="path-detail-actions">
            <Link className="btn btn-primary" to={`/dashboard/explore/${path.slug}`}>
              {user ? t("View in dashboard","عرض في لوحة التحكم") : t("Sign in to choose this path","سجّل الدخول لاختيار المسار")}
            </Link>
          </div>
        )}
      </div>}
      <div className="path-detail-hero-footer">
        <ul className="path-detail-facts" aria-label={t("Curriculum at a glance","نظرة عامة على المنهج")}>
          <li><Icon icon={faDiagramProject} /> {t(`${modules.length} ${modules.length === 1 ? groupLabel : groupLabel + "s"}`, `${hasSequence ? "عدد الوحدات" : "عدد مجموعات المهارات"} ${modules.length}`)}</li>
          <li><Icon icon={faListCheck} /> {t(`${path.skills.length} ${path.skills.length === 1 ? "skill" : "skills"}`, `عدد المهارات ${path.skills.length}`)}</li>
        </ul>
        {modules.length > 0 && <a className="btn btn-outline path-detail-roadmap-button" href="#path-roadmap">
          {t("View roadmap", "عرض خريطة التعلّم")} <Icon icon={faArrowDown} />
        </a>}
      </div>
    </header>

    {modules.length > 0
      ? <PathRoadmap key={path.slug} modules={modules} hasSequence={hasSequence} />
      : <section className="path-detail-empty"><h2>{t("Learning roadmap", "خريطة التعلّم")}</h2><p>{t("No skills have been assigned to this path yet.", "لم تُضف مهارات إلى المسار بعد.")}</p></section>}
  </div>;
}

function PathAvailability({ coverage }) {
  const { t } = useLanguage();
  const { ready_lesson_outcomes: ready, required_leaf_count: required, placement_ready: hasPlacement } = coverage;

  return <section className="path-detail-availability" aria-labelledby="path-availability-title">
    <h2 id="path-availability-title">{t("Path availability", "جاهزية المسار")}</h2>
    <div className="path-detail-coverage">
      <span>{t("Skills with published lessons", "المهارات التي لها دروس منشورة")}</span>
      {required > 0 && <strong>{t(`${ready} of ${required} required skills`, `${ready} من أصل ${required} من المهارات المطلوبة`)}</strong>}
      {required > 0 && <progress value={ready} max={required} aria-label={t("Required skills with published lessons", "المهارات المطلوبة ذات الدروس المنشورة")} />}
      {required === 0 && <p>{t("Required skills haven’t been configured yet.", "لم تُحدّد المهارات المطلوبة بعد.")}</p>}
    </div>
    <div className="path-detail-placement">
      <span>{t("Placement assessment coverage", "تغطية اختبار تحديد المستوى")}</span>
      <span className="path-detail-readiness" data-ready={hasPlacement}>{hasPlacement ? t("Ready", "جاهز") : t("Pending", "قيد الانتظار")}</span>
      {!hasPlacement && <p>{t("Full placement assessment coverage for this path is still pending.", "لم يكتمل إعداد اختبار تحديد المستوى لهذا المسار بعد.")}</p>}
    </div>
  </section>;
}

export function JoinPath({ slug, title }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function join() {
    setSaving(true);
    setError(null);
    try {
      await activateStudentPath(slug);
      navigate("/dashboard", { replace: true });
    } catch (failure) {
      setError(pathActivationError(failure));
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  }

  return <div className="path-detail-actions">
    <p className="path-detail-enrollment-note">{t("Choose one learning path. You cannot switch after confirming.", "اختر مسارًا واحدًا. لا يمكنك تغييره بعد التأكيد.")}</p>
    {!error?.selected && <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)}>
      {t("Choose this path", "اختر هذا المسار")}
    </button>}
    {confirming && <Confirm title={t(`Choose ${title}?`, `هل تختار ${title}؟`)} label={t("Confirm path", "تأكيد المسار")} busy={saving}
      onCancel={() => setConfirming(false)} onConfirm={join}>
      <p>{t("You can’t switch paths after confirming. Your dashboard will show your next step, including a placement quiz if needed. Confirming won’t start a timer.", "لا يمكنك تغيير المسار بعد التأكيد. ستعرض اللوحة خطوتك التالية واختبار تحديد المستوى إذا لزم. لن يبدأ المؤقت الآن.")}</p>
    </Confirm>}
    <PathActivationFeedback error={error} className="path-detail-join-error" billingPath="/manage-plan" />
  </div>;
}
