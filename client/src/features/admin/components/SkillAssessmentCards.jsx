import { useEffect, useEffectEvent, useState } from "react";
import { Link } from "react-router";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import { Notice } from "../../../components/ui/SharedUi";
import { ResourceState } from "../../learning/components/FeatureUi";
import { useResource } from "../../learning/hooks/useResource";
import { getCsrfCookie } from "../../services/authService";
import api from "../../services/api";
import { AdminStatus } from "./AdminData";
import "./SkillAssessmentCards.css";

const PAGE_SIZE = 12;
const queued = (request) => request?.status === "queued" || request?.status === "running";

function cardStatus(skill, request) {
  if (queued(request)) return request.status === "queued" ? "Queued" : "Generating";
  if (request?.status === "failed") return "Generation failed";
  if (skill.draft_id) return "Draft ready";
  if (skill.published_id) return "Published";
  if (skill.has_context) return "Ready to generate";
  return "Needs lesson content";
}

function assessmentLink(id) {
  return `?view=library&edit=${id}`;
}

export default function SkillAssessmentCards() {
  const catalog = useResource("/api/admin/quizzes/generation-skills");
  const requests = useResource("/api/admin/quiz-generation-requests");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [readyOnly, setReadyOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [submitting, setSubmitting] = useState(null);
  const [notice, setNotice] = useState(null);
  const [acceptedRequest, setAcceptedRequest] = useState(null);
  const skills = catalog.data?.skills ?? [];
  const groups = [...new Set(skills.map((skill) => skill.group).filter(Boolean))].sort();
  const bySkill = new Map();
  for (const request of requests.data ?? []) {
    if (!bySkill.has(request.skill_id)) bySkill.set(request.skill_id, request);
  }
  if (acceptedRequest && bySkill.get(acceptedRequest.skill_id)?.id !== acceptedRequest.id) {
    bySkill.set(acceptedRequest.skill_id, acceptedRequest);
  }
  const pending = [...bySkill.values()].some(queued);
  const refresh = useEffectEvent(() => {
    requests.refresh();
    catalog.refresh();
  });
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => refresh(), 5000);
    return () => clearInterval(timer);
  }, [pending]);

  const matches = skills.filter((skill) =>
    (!group || skill.group === group) &&
    (!readyOnly || skill.has_context) &&
    `${skill.name} ${skill.group ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()),
  ).sort((first, second) =>
    Number(queued(bySkill.get(second.id)) || second.has_context) - Number(queued(bySkill.get(first.id)) || first.has_context),
  );
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const shown = matches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  async function generate(skill) {
    setSubmitting(skill.id);
    setNotice(null);
    try {
      await getCsrfCookie();
      const { data } = await api.post(`/api/admin/skills/${skill.id}/quizzes/generate`);
      setAcceptedRequest({ id: data.request_id, skill_id: skill.id, status: data.status });
      setNotice({ message: data.message });
      requests.refresh();
      catalog.refresh();
    } catch (failure) {
      setNotice({ error: true, message: failure.response?.data?.message ?? "Unable to queue this assessment. Try again." });
      requests.refresh();
      catalog.refresh();
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <ResourceState resource={catalog}>
      {catalog.data && <section aria-labelledby="skill-assessment-heading" className="skill-assessment-workspace">
        <header className="skill-assessment-heading">
          <div>
            <h2 id="skill-assessment-heading">Assessments by skill</h2>
            <p>Generate a 20-question checkpoint from published lessons. Review the draft and answer key before publishing.</p>
          </div>
          <button type="button" className="btn btn-outline" onClick={() => { requests.refresh(); catalog.refresh(); }}>Refresh status</button>
        </header>
        {!catalog.data.ai_configured && <Notice error>AI generation is unavailable. Configure the AI service to generate drafts.</Notice>}
        {requests.error && <Notice error>{requests.error}</Notice>}
        {notice && <Notice error={notice.error}>{notice.message}</Notice>}
        <div className="sp-toolbar skill-assessment-filters">
          <label>Find a skill<input type="search" placeholder="Search by skill or group" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
          <label>Skill group<select value={group} onChange={(event) => { setGroup(event.target.value); setPage(1); }}>
            <option value="">All groups</option>
            {groups.map((name) => <option key={name}>{name}</option>)}
          </select></label>
          <label className="sp-check"><input type="checkbox" checked={readyOnly} onChange={(event) => { setReadyOnly(event.target.checked); setPage(1); }} /> Generation-ready only</label>
        </div>
        <p className="skill-assessment-count" role="status">{matches.length} skills · {matches.filter((skill) => skill.has_context).length} with generation-ready content</p>
        {shown.length > 0 ? <ul className="skill-assessment-grid">
          {shown.map((skill) => {
            const request = bySkill.get(skill.id);
            const state = cardStatus(skill, request);
            const assessmentId = skill.draft_id ?? skill.published_id ?? request?.quiz_id;
            const canGenerate = catalog.data.ai_configured && skill.has_context && !queued(request) && !skill.draft_id;
            const statusTone = queued(request) ? "processing" : state === "Published" || state === "Ready to generate" ? "ready" : state === "Generation failed" ? "failed" : "draft";
            return <li className="skill-assessment-card" key={skill.id}>
              <div className="skill-assessment-card-title">
                <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
                <div><h3>{skill.name}</h3>{skill.group && <p>{skill.group}</p>}</div>
              </div>
              <AdminStatus value={statusTone} label={state} />
              <p>{queued(request) ? "The draft will appear here when it’s ready."
                : request?.error ?? (!skill.has_context
                  ? skill.ready_lessons_count > 0 ? "The published transcript needs more content."
                    : skill.lessons_count > 0 ? "This skill needs a published lesson with a finished transcript."
                    : "Add a lesson to this skill to start preparing an assessment."
                  : `${skill.ready_lessons_count} published ${skill.ready_lessons_count === 1 ? "lesson" : "lessons"} with transcripts`)}</p>
              <div className="skill-assessment-card-actions">
                {assessmentId ? <Link className={skill.draft_id ? "btn btn-primary" : "btn btn-outline"} to={assessmentLink(assessmentId)}>
                  {skill.draft_id ? "Review draft" : "View assessment"}
                </Link> : !queued(request) && !skill.has_context && <Link className="btn btn-outline" to={`/admin/content?skill_id=${skill.id}`}>
                  {skill.lessons_count > 0 ? "Open lessons" : "Manage lessons"}
                </Link>}
                {canGenerate && <button type="button" className="btn btn-primary" disabled={submitting !== null || requests.loading} onClick={() => generate(skill)}>
                  {submitting === skill.id ? "Queuing…" : request?.status === "failed" ? "Retry generation" : skill.published_id ? "Generate new draft" : "Generate draft"}
                </button>}
                {skill.draft_id && skill.published_id && <Link to={assessmentLink(skill.published_id)}>View published</Link>}
              </div>
            </li>;
          })}
        </ul> : <p className="sp-panel">No skills match these filters.</p>}
        {pages > 1 && <nav className="skill-assessment-pagination" aria-label="Skill cards pagination">
          <button type="button" className="btn btn-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <span>Page {currentPage} of {pages}</span>
          <button type="button" className="btn btn-outline" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next</button>
        </nav>}
      </section>}
    </ResourceState>
  );
}
