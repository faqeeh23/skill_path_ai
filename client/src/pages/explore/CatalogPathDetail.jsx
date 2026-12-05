import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { faArrowDown, faArrowLeft, faDiagramProject, faListCheck } from "@fortawesome/free-solid-svg-icons";
import { Empty, Icon, Notice } from "../../components/ui/SharedUi";
import PathTechnologyMarks from "../../components/ui/PathTechnologyMarks";
import { activateStudentPath, getCatalogPath } from "../../features/services/catalogService";
import { useAuth } from "../../hooks/useAuth";
import PathRoadmap from "./PathRoadmap";
import { roadmapModules } from "./pathPresentation";
import "./CatalogPathDetail.css";

export default function CatalogPathDetail({ dashboard }) {
  const { pathId } = useParams();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const current = result?.id === pathId && result.attempt === attempt ? result : null;
  const base = dashboard ? "/dashboard/explore" : "/paths";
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

  if (!current) return <div className={dashboard ? "" : "sp-public"}><p role="status">Loading learning path…</p></div>;
  if (current.status === 404) return <div className={dashboard ? "" : "sp-public"}>
    <Empty title="Path not found" to={base} label="Browse learning paths">Choose an available path from the catalog.</Empty>
  </div>;
  if (!current.path) return <div className={dashboard ? "" : "sp-public"}>
    <Notice error>Unable to load this learning path.</Notice>
    <button className="btn btn-outline" onClick={() => setAttempt(attempt + 1)}>Try again</button>
  </div>;

  const { path } = current;
  const modules = roadmapModules(path);
  const hasSequence = Boolean(path.curriculum?.length);

  function viewRoadmap() {
    const heading = document.getElementById("path-roadmap");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }

  return <div className={`path-detail${dashboard ? " path-detail--dashboard" : ""}`}>
    <Link className="path-detail-back" to={base}><Icon icon={faArrowLeft} /> All learning paths</Link>
    <header className="path-detail-hero">
      <div className="path-detail-intro">
        <div className="path-detail-goal">
          <PathTechnologyMarks path={path} size="xs" />
          <span>{path.career_goal?.name}</span>
        </div>
        <h1>{path.title}</h1>
        {path.description && <p className="path-detail-description">{path.description}</p>}
        <ul className="path-detail-facts" aria-label="Curriculum at a glance">
          <li><Icon icon={faDiagramProject} /> {modules.length} {hasSequence ? "modules" : "skill groups"}</li>
          <li><Icon icon={faListCheck} /> {path.skills.length} skills</li>
        </ul>
      </div>
      <div className="path-detail-action-area">
        <div className="path-detail-actions">
          {dashboard ? <JoinPath key={path.slug} slug={path.slug} /> : !loading && (!user || user.role === "student") && (
            <Link className="btn btn-primary" to={`/dashboard/explore/${path.slug}`}>
              {user ? "Choose this path" : "Sign in to choose this path"}
            </Link>
          )}
          {path.coverage && <section className="learning-section"><h2>Content availability</h2><p>{path.coverage.ready_lesson_outcomes} of {path.coverage.required_leaf_count} required outcomes have published, ready lessons.</p><p>{path.coverage.curriculum_ready ? "Required lesson coverage is ready." : "This curriculum is not fully available yet. Choosing it saves your selection; missing lessons will not be replaced with demo content."} {path.coverage.placement_ready ? "Placement coverage is ready." : "Placement coverage is incomplete."}</p></section>}

    {modules.length > 0 && <button type="button" className="btn path-detail-roadmap-button" onClick={viewRoadmap}>
            View roadmap <Icon icon={faArrowDown} />
          </button>}
        </div>
        {dashboard && <p className="path-detail-enrollment-note">Choosing this path pauses any other active enrollment and saves its progress.</p>}
      </div>
    </header>

    {path.coverage && <section className="learning-section"><h2>Content availability</h2><p>{path.coverage.ready_lesson_outcomes} of {path.coverage.required_leaf_count} required outcomes have published, ready lessons.</p><p>{path.coverage.curriculum_ready ? "Required lesson coverage is ready." : "This curriculum is not fully available yet. Choosing it saves your selection; missing lessons will not be replaced with demo content."} {path.coverage.placement_ready ? "Placement coverage is ready." : "Placement coverage is incomplete."}</p></section>}

    {modules.length > 0
      ? <PathRoadmap key={path.slug} modules={modules} hasSequence={hasSequence} />
      : <section className="path-detail-empty"><h2>Learning roadmap</h2><p>No skills have been assigned to this path yet.</p></section>}
  </div>;
}

function JoinPath({ slug }) {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    setSaving(true);
    setError("");
    try {
      await activateStudentPath(slug);
      navigate("/dashboard/onboarding");
    } catch (failure) {
      setError(failure.response?.status === 404
        ? "This path is no longer available."
        : "Unable to choose this path. Try again.");
      setSaving(false);
    }
  }

  return <>
    <button type="button" className="btn btn-primary" onClick={join} disabled={saving}>
      {saving ? "Saving…" : "Choose this path"}
    </button>
    {error && <p className="path-detail-join-error" role="alert">{error}</p>}
  </>;
}
