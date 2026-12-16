import { useState } from "react";
import { Link } from "react-router";
import { Header, Notice } from "../../components/ui/SharedUi";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState, StatusPill } from "../learning/components/FeatureUi";
import ProposalReview from "../projects/ProposalReview";
import { InstructorFilters, InstructorPagination } from "./InstructorUi";
import { useInstructorList } from "./useInstructorList";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";

const sections = {
  paths: { title: "Learning paths", description: "See how skills are grouped in each curriculum.", search: "Search path titles", empty: "Learning paths will appear here when they are added to the curriculum." },
  students: { title: "Learner progress", description: "See lesson completion and assessment activity on paths connected to your lessons.", search: "Search learner names", empty: "Learners will appear here once they’re assigned lessons you teach." },
  projects: { title: "Project reviews", description: "Review project ideas, approve a proposal, or request changes.", search: "Search project titles", empty: "Project ideas will appear here when learners submit them for review." },
};
const projectFilters = [["", "All proposals"], ["proposed", "Awaiting review"], ["needs_changes", "Changes requested"], ["approved", "Approved"]];

function Review({ row, onSaved, onCancel }) {
  const [feedback, setFeedback] = useState(row.ai_feedback ?? "");
  const [decision, setDecision] = useState(row.status === "approved" ? "approved" : "needs_changes");
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || stale || feedback.trim().length < 10) return;
    setError("");
    setBusy(true);
    try {
      await getCsrfCookie();
      await api.put(`/api/instructor/projects/${row.id}`, { feedback: feedback.trim(), status: decision, proposal_revision: row.proposal_revision });
      onSaved(decision);
    } catch (failure) {
      setStale(failure.response?.status === 409);
      setError(Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ?? failure.response?.data?.message ?? "Feedback could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="sp-form instructor-project-form" onSubmit={submit}>
      <label>Feedback for the learner<textarea required minLength={10} maxLength={6000} rows={4} value={feedback} onChange={(event) => setFeedback(event.target.value)} /></label>
      <label>Decision<select value={decision} onChange={(event) => setDecision(event.target.value)}>
        <option value="needs_changes">Request changes</option>
        <option value="approved">Approve idea</option>
      </select></label>
      <div className="sp-actions">
        <button className="btn btn-primary" disabled={busy || stale || feedback.trim().length < 10}>{busy ? "Saving…" : decision === "approved" ? "Approve and send" : "Request changes"}</button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onCancel}>{stale ? "Close and reload proposal" : "Cancel review"}</button>
      </div>
      {error && <Notice error>{error}</Notice>}
    </form>
  );
}

function PathRow({ row }) {
  return (
    <details className="instructor-disclosure">
      <summary>
        <div><h3>{row.title}</h3><span>{row.career_goal?.name}</span></div>
        <div className="instructor-meta"><span>{row.skills?.length ?? 0} skills</span><span>{row.enrollments_count} enrollments</span></div>
      </summary>
      <div className="instructor-disclosure-body">
        {row.description && <p>{row.description}</p>}
        {row.skills?.length > 0 && <ul className="instructor-skills" aria-label="Path skills">
          {row.skills.map((skill) => <li key={skill.id}>{skill.name}</li>)}
        </ul>}
      </div>
    </details>
  );
}

function LearnerRow({ row }) {
  const name = row.user?.name ?? "Learner";
  return (
    <article className="instructor-row instructor-learner-row">
      <div><h3>{name}</h3><div className="instructor-meta"><span>{row.path?.title}</span><StatusPill value={row.status} /></div></div>
      <div className="instructor-learner-progress">
        <span>{row.completed_lessons_count} of {row.path_items_count} lessons completed</span>
        <progress value={row.completed_lessons_count} max={row.path_items_count || 1} aria-label={`Lesson completion for ${name}`} />
      </div>
      <div className="instructor-meta">{row.quiz_submissions_count} assessment attempts</div>
    </article>
  );
}

function ProjectRow({ row, open, onToggle, onSaved, onCancel }) {
  const status = row.status === "proposed" ? "Awaiting review" : row.status === "needs_changes" ? "Changes requested" : row.status;
  return (
    <article>
      <div className="instructor-row instructor-record-row">
        <div><h3>{row.title}</h3><div className="instructor-meta"><span>{row.enrollment?.user?.name}</span><span>{row.enrollment?.path?.title}</span></div></div>
        <div className="instructor-meta"><StatusPill value={row.status} label={status} /></div>
        <button type="button" className={open || row.status !== "proposed" ? "btn btn-outline" : "btn btn-primary"} aria-expanded={open} aria-controls={`instructor-project-${row.id}`} onClick={onToggle}>
          {open ? "Close proposal" : row.status === "proposed" ? "Review proposal" : "View proposal"}
        </button>
      </div>
      <div id={`instructor-project-${row.id}`} hidden={!open}>
        {open && <div className="instructor-project-detail">
          <div>
            <h4>Project idea</h4>
            <p className="learning-preserve-text">{row.description}</p>
            {row.ai_review && <details className="instructor-ai-review"><summary>AI suggestions</summary><ProposalReview project={row} /></details>}
          </div>
          <Review key={`${row.id}-${row.proposal_revision}`} row={row} onSaved={onSaved} onCancel={onCancel} />
        </div>}
      </div>
    </article>
  );
}

export default function InstructorRecords({ section }) {
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const list = useInstructorList(section);
  const resource = useResource(list.url);
  const config = sections[section];
  const results = resource.data?.data ?? [];

  function close() {
    setSelected(null);
    resource.refresh();
  }

  return (
    <>
      <Header title={config.title}>{config.description}</Header>
      {notice && <Notice>{notice}</Notice>}
      <InstructorFilters list={list} searchLabel={config.search} options={section === "projects" ? projectFilters : undefined} />
      <ResourceState resource={resource}>
        <section className="instructor-list" aria-label={config.title}>
          <div className="instructor-list-heading"><h2>{section === "projects" ? "Proposals" : config.title}</h2><span>{resource.data?.total ?? 0} results</span></div>
          {results.map((row) => section === "paths" ? (
            <PathRow key={row.id} row={row} />
          ) : section === "students" ? (
            <LearnerRow key={row.id} row={row} />
          ) : (
            <ProjectRow key={row.id} row={row} open={selected === row.id} onToggle={() => setSelected(selected === row.id ? null : row.id)}
              onCancel={close} onSaved={(decision) => {
                close();
                setNotice(decision === "approved" ? "Project idea approved." : "Changes requested.");
              }} />
          ))}
          {results.length === 0 && <div className="instructor-empty">
            <h3>{list.search || list.filter ? "No matching results" : "Nothing to review yet"}</h3>
            <p>{list.search || list.filter ? "Try another search or filter." : config.empty}</p>
            {!list.search && !list.filter && section === "students" && <Link className="btn btn-outline" to="/instructor/lessons">View lessons</Link>}
          </div>}
        </section>
        <InstructorPagination data={resource.data} page={list.page} setPage={list.setPage} />
      </ResourceState>
    </>
  );
}
