import { useEffect, useEffectEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { faClipboardCheck } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon, Notice } from "../../../components/ui/SharedUi";
import { ResourceState } from "../../learning/components/FeatureUi";
import { useResource } from "../../learning/hooks/useResource";
import { getCsrfCookie } from "../../services/authService";
import api from "../../services/api";
import { AdminStatus } from "../components/AdminData";
import { adminError } from "../services/adminService";
import { AssessmentLibrary } from "./Quizzes";
import "./PlacementAssessments.css";

const endpoint = "/api/admin/placement-assessments/paths";
const pending = (request) => ["queued", "running"].includes(request?.status);

function SelectedPath({ path, aiConfigured, edit }) {
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const resource = useResource(`${endpoint}/${path.id}`);
  const data = resource.data;
  const generation = data?.generation;
  const generating = pending(generation);
  const uncovered = data?.skills.filter((skill) => !skill.has_published_questions) ?? [];
  const refresh = useEffectEvent(() => resource.refresh());
  useEffect(() => {
    if (!generating) return;
    const timer = setInterval(() => refresh(), 5000);
    return () => clearInterval(timer);
  }, [generating]);

  async function generate() {
    setBusy(true);
    setNotice(null);
    try {
      await getCsrfCookie();
      await api.post(`${endpoint}/${path.id}/generate`);
      resource.refresh();
    } catch (error) {
      setNotice(adminError(error, "Unable to schedule placement generation."));
    } finally {
      setBusy(false);
    }
  }

  return <ResourceState resource={resource}>
    {data && <>
      <section className="placement-generation sp-panel" aria-labelledby="placement-generate-title">
        <div>
          <h2 id="placement-generate-title">Generate a draft with AI</h2>
          <p><strong>{data.published_skill_count} of {data.skills.length}</strong> required skills have published questions. Learners need evidence for every required skill before their study plan starts.</p>
          <p>Each draft includes a foundational and an applied question for up to three skills. Skills without published questions come first.</p>
          {uncovered.length > 0 && <details className="placement-coverage">
            <summary>{uncovered.length} {uncovered.length === 1 ? "skill needs" : "skills need"} published questions</summary>
            <ul>{uncovered.map((skill) => <li key={skill.id}>{skill.name}</li>)}</ul>
          </details>}
          {!data.skills.length && <Notice>Assign required skills in Curriculum to prepare this path for placement.</Notice>}
          {!aiConfigured && <Notice error>AI generation is unavailable. You can add a manual assessment below.</Notice>}
          {notice && <Notice error>{notice}</Notice>}
          {generation?.status === "failed" && <Notice error>{generation.error}</Notice>}
        </div>
        <div className="placement-generation-actions" aria-live="polite">
          {pending(generation) && <AdminStatus value="processing" label={generation.status === "queued" ? "Generation queued" : "Generating questions"} />}
          {generation?.quiz_id && <Link className="btn btn-outline" to={`?path=${path.id}&edit=${generation.quiz_id}`}>
            {data.has_generated_draft ? "Review generated draft" : "View generated assessment"}
          </Link>}
          {!data.has_generated_draft && <button type="button" className="btn btn-primary" disabled={busy || pending(generation) || !aiConfigured || !data.skills.length} onClick={generate}>
            {busy ? "Queuing…" : generation?.status === "failed" ? "Retry generation" : "Generate draft"}
          </button>}
        </div>
      </section>
      <AssessmentLibrary key={edit ?? "library"} placement={{ pathId: path.id, title: path.title, skills: data.skills }} revision={generation?.quiz_id} onChanged={resource.refresh} />
    </>}
  </ResourceState>;
}

export default function PlacementAssessments() {
  const [params, setParams] = useSearchParams();
  const resource = useResource(endpoint);
  const paths = resource.data?.paths ?? [];
  const path = paths.find((item) => String(item.id) === params.get("path")) ?? paths[0];

  return <>
    <Header title={<><Icon icon={faClipboardCheck} /> Placement assessments</>}>
      Assess each learner’s starting level before their first lessons in a path.
    </Header>
    <ResourceState resource={resource}>
      {path ? <>
        <div className="sp-toolbar placement-path">
          <label>Learning path
            <select value={path.id} onChange={(event) => setParams({ path: event.target.value })}>
              {paths.map((item) => <option key={item.id} value={item.id}>{item.title}{!item.is_active && " (inactive)"}</option>)}
            </select>
          </label>
        </div>
        <SelectedPath key={path.id} path={path} aiConfigured={resource.data.ai_configured} edit={params.get("edit")} />
      </> : <p className="sp-panel">Create a learning path in <Link to="/admin/curriculum">Curriculum</Link> to add a placement assessment.</p>}
    </ResourceState>
  </>;
}
