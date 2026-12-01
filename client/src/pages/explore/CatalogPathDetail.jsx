import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Empty, Header, Notice } from "../../components/ui/SharedUi";
import SkillTree from "../../components/ui/SkillTree";
import TechnologyMark, { TechnologyStrip } from "../../components/ui/TechnologyMark";
import { activateStudentPath, getCatalogPath } from "../../features/services/catalogService";
import { useAuth } from "../../hooks/useAuth";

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
  const tree = path.skill_tree ?? path.skills;
  const skills = Object.fromEntries(tree.map((skill) => [skill.id, { ...skill, title: skill.name, children: [] }]));
  const roots = [];
  for (const skill of tree) {
    if (skills[skill.parent_id]) skills[skill.parent_id].children.push(skill.id);
    else roots.push(skill.id);
  }
  const technologies = roots.map((id) => skills[id]);

  return <div className={dashboard ? "" : "sp-public"}>
    <Link className="sp-back" to={base}>Back to learning paths</Link>
    <Header eyebrow={path.career_goal.name} title={path.title} action={dashboard
      ? <JoinPath key={path.slug} slug={path.slug} />
      : !loading && (!user || user.role === "student") && <Link className="btn btn-primary"
        to={`/dashboard/explore/${path.slug}`}>{user ? "Choose this path" : "Sign in to choose this path"}</Link>}>
      {path.description}
    </Header>
    {dashboard && <p>Choosing this path pauses another active enrollment and keeps its progress.</p>}
    {technologies.length > 0 && <TechnologyStrip technologies={technologies} />}

    {path.curriculum?.length > 0 && <section className="sp-panel">
      <h2>Curriculum</h2>
      {path.curriculum.map((stage) => <details key={stage.skills[0].id}>
        <summary>{stage.title} · {stage.skills.length} {stage.skills.length === 1 ? "skill" : "skills"}</summary>
        <ol>{stage.skills.map((skill) => <li key={skill.id}>
          {skill.name}{!skill.is_required && <> · Optional</>}
        </li>)}</ol>
      </details>)}
    </section>}

    <section className="sp-panel">
      <h2>Skills in this path</h2>
      {roots.length ? <SkillTree roots={roots} skills={skills} renderMark={(id) =>
        <TechnologyMark technology={skills[id].slug} name={skills[id].name} iconUrl={skills[id].icon_url} size="xs" />}
      /> : <p>No skills have been assigned yet.</p>}
    </section>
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
      navigate("/dashboard/path");
    } catch (failure) {
      setError(failure.response?.status === 404
        ? "This path is no longer available."
        : "Unable to choose this path. Try again.");
      setSaving(false);
    }
  }

  return <div>
    <button type="button" className="btn btn-primary" onClick={join} disabled={saving}>
      {saving ? "Saving…" : "Choose this path"}
    </button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
