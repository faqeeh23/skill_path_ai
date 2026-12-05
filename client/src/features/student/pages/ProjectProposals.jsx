import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import ProposalReview from "../../projects/ProposalReview";
import { Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { LearnerPageHeader } from "../LearnerWorkspace";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";

function IdeaEditor({ enrollment, onCancel, onSaved }) {
  const project = enrollment.project;
  const [form, setForm] = useState({
    title: project?.title ?? "",
    description: project?.description ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await getCsrfCookie();
      await api.post("/api/student/project-proposals", {
        ...form,
        proposal_revision: project?.proposal_revision ?? 0,
        enrollment_id: enrollment.id,
      });
      onSaved();
    } catch (failure) {
      setError(
        Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ??
          failure.response?.data?.message ??
          "Unable to save. Your draft is retained for retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="sp-form learner-panel learner-panel-body learner-project-editor" onSubmit={save}>
      <h2>{project ? "Revise your idea" : "Describe your project idea"}</h2>
      <p>
        {enrollment.path.title}. Saving a revision requests a new instructor
        review; the previous decision no longer applies.
      </p>
      <Notice error>{error}</Notice>
      <label>
        Project title
        <input
          autoFocus
          required
          maxLength={150}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
      </label>
      <label>
        Problem, approach and skills demonstrated
        <textarea
          required
          minLength={30}
          maxLength={6000}
          rows={9}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      <div className="sp-actions">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Submitting…" : "Submit for instructor review"}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
const decisionLabels = {
  approved: "Approved",
  needs_changes: "Changes requested",
  proposed: "Awaiting review",
};

export default function ProjectProposals() {
  const access = useResource("/api/billing/entitlements");
  const resource = useResource("/api/student/project-proposals", 15000);
  const [params] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const focusedId = params.get("enrollment");
  const enrollments = (resource.data ?? []).filter((enrollment) => !focusedId || String(enrollment.id) === focusedId);
  const active = enrollments.find((enrollment) => enrollment.status === "active");
  const rows = enrollments.filter((enrollment) => enrollment.project);
  const canSubmit = access.data?.features?.project_proposal === true;
  const isEditing = active && editing === active.id;

  return (
    <div className="learner-workspace learner-account-page">
      <LearnerPageHeader title="Your project idea" description="Submit a proposal and follow your instructor’s feedback.">
        {active && canSubmit && !isEditing && <button type="button" className="btn btn-primary" onClick={() => setEditing(active.id)}>
          {active.project ? "Revise idea" : "Propose an idea"}
        </button>}
      </LearnerPageHeader>
      <Notice>{notice}</Notice>
      {access.error && <div className="learner-inline-note">
        <Notice error>{access.error}</Notice>
        <button type="button" className="btn btn-outline" onClick={access.refresh}>Check access again</button>
      </div>}
      {access.data?.features?.project_proposal === false && <aside className="learner-inline-note learner-access-note" aria-label="Project submission access">
        <div><strong>Submitting or revising an idea requires Pro</strong><p>You can still read your proposals and feedback below.</p></div>
        <Link className="btn btn-outline" to="/dashboard/billing">View Pro access</Link>
      </aside>}
      <ResourceState resource={resource}>
        {isEditing && canSubmit && (
          <IdeaEditor
            key={`${active.id}-${active.project?.proposal_revision ?? 0}`}
            enrollment={active}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              setNotice("Idea saved for instructor review.");
              resource.refresh();
            }}
          />
        )}
        {!rows.length && !isEditing && <section className="learner-panel learner-panel-body">
          <h2>No project proposal yet</h2>
          <p>{active ? "Your submitted project idea and instructor feedback will appear here." : "Activate a learning path before proposing an idea."}</p>
          {!active && <Link to="/dashboard/path">Open learning paths</Link>}
        </section>}
        {rows.map(({ id, path, project }) => (
          <article className="learner-panel learner-project-record" key={id}>
            <header className="learner-panel-heading">
              <div><h2>{project.title}</h2><p>{path.title}</p></div>
              <span className="learner-state" data-state={project.status === "approved" ? "mastered" : project.status === "needs_changes" ? "below_target" : undefined}>
                {decisionLabels[project.status] ?? project.status.replaceAll("_", " ")}
              </span>
            </header>
            <div className="learner-project-grid">
              <section className="learner-panel-body">
                <h3>Proposal <span>Revision {project.proposal_revision}</span></h3>
                <p className="learning-preserve-text">{project.description}</p>
              </section>
              <section className="learner-panel-body learner-instructor-feedback">
                <h3>Instructor feedback</h3>
                <p className="learning-preserve-text">{project.ai_feedback ?? "Your instructor hasn’t left feedback on this revision yet."}</p>
              </section>
            </div>
            <details className="learner-panel-disclosure">
              <summary>AI suggestions for this revision</summary>
              <ProposalReview project={project} />
            </details>
          </article>
        ))}
        {rows.length > 0 && <p className="learner-evidence-footnote">Instructor approval covers the proposal only.</p>}
      </ResourceState>
    </div>
  );
}
