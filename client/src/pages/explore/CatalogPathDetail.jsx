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
  const groupLabel = hasSequence ? "module" : "skill group";
  const canChoose = dashboard || firstPath || (!loading && (!user || user.role === "student"));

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

      </div>
      {(path.coverage || canChoose) && <div className="path-detail-action-area">
        {path.coverage && <PathAvailability coverage={path.coverage} />}
        {firstPath ? <JoinPath key={path.slug} slug={path.slug} title={path.title} />
        : dashboard ? <div className="path-detail-actions">
          <Link className="btn btn-primary" to="/dashboard/path">Open my learning path</Link>
          <p className="path-detail-enrollment-note">You can preview other curricula. Your chosen path stays the same.</p>
        </div> : canChoose && (
          <div className="path-detail-actions">
            <Link className="btn btn-primary" to={`/dashboard/explore/${path.slug}`}>
              {user ? "View in dashboard" : "Sign in to choose this path"}
            </Link>
          </div>
        )}
      </div>}
      <div className="path-detail-hero-footer">
        <ul className="path-detail-facts" aria-label="Curriculum at a glance">
          <li><Icon icon={faDiagramProject} /> {modules.length} {modules.length === 1 ? groupLabel : `${groupLabel}s`}</li>
          <li><Icon icon={faListCheck} /> {path.skills.length} {path.skills.length === 1 ? "skill" : "skills"}</li>
        </ul>
        {modules.length > 0 && <a className="btn btn-outline path-detail-roadmap-button" href="#path-roadmap">
          View roadmap <Icon icon={faArrowDown} />
        </a>}
      </div>
    </header>

    {modules.length > 0
      ? <PathRoadmap key={path.slug} modules={modules} hasSequence={hasSequence} />
      : <section className="path-detail-empty"><h2>Learning roadmap</h2><p>No skills have been assigned to this path yet.</p></section>}
  </div>;
}

function PathAvailability({ coverage }) {
  const { ready_lesson_outcomes: ready, required_leaf_count: required, placement_ready: hasPlacement } = coverage;

  return <section className="path-detail-availability" aria-labelledby="path-availability-title">
    <h2 id="path-availability-title">Path availability</h2>
    <div className="path-detail-coverage">
      <span>Skills with published lessons</span>
      {required > 0 && <strong>{ready} of {required} required skills</strong>}
      {required > 0 && <progress value={ready} max={required} aria-label="Required skills with published lessons" />}
      {required === 0 && <p>Required skills haven’t been configured yet.</p>}
    </div>
    <div className="path-detail-placement">
      <span>Placement assessment coverage</span>
      <span className="path-detail-readiness" data-ready={hasPlacement}>{hasPlacement ? "Ready" : "Pending"}</span>
      {!hasPlacement && <p>Full placement assessment coverage for this path is still pending.</p>}
    </div>
  </section>;
}

export function JoinPath({ slug, title }) {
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
    <p className="path-detail-enrollment-note">Choose one learning path. You cannot switch after confirming.</p>
    {!error?.selected && <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)}>
      Choose this path
    </button>}
    {confirming && <Confirm title={`Choose ${title}?`} label="Confirm path" busy={saving}
      onCancel={() => setConfirming(false)} onConfirm={join}>
      <p>You can’t switch paths after confirming. Your dashboard will show your next step, including a placement quiz if needed. Confirming won’t start a timer.</p>
    </Confirm>}
    <PathActivationFeedback error={error} className="path-detail-join-error" billingPath="/manage-plan" />
  </div>;
}
