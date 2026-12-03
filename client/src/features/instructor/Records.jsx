import ProposalReview from "../projects/ProposalReview";
import { useState } from "react";
import { Header, Notice } from "../../components/ui/SharedUi";
import { useResource } from "../learning/hooks/useResource";
import {
  ResourceState,
  StatusPill,
  Pagination,
} from "../learning/components/FeatureUi";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";
function Review({ row, onSaved }) {
  const [feedback, setFeedback] = useState(row.ai_feedback ?? "");
  const [status, setStatus] = useState(
    row.status === "approved" ? "approved" : "needs_changes",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await getCsrfCookie();
      await api.put(`/api/instructor/projects/${row.id}`, { feedback, status, proposal_revision: row.proposal_revision });
      onSaved();
    } catch (failure) {
      setError(
        failure.response?.data?.message ?? "Feedback could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="sp-form" onSubmit={save}>
      <label>
        Feedback
        <textarea
          required
          minLength={10}
          maxLength={6000}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
        />
      </label>
      <label>
        Decision
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="needs_changes">Request changes</option>
          <option value="approved">Approve idea</option>
        </select>
      </label>
      {error && <Notice error>{error}</Notice>}
      <button className="btn btn-primary" disabled={busy}>
        Save review
      </button>
    </form>
  );
}
export default function InstructorRecords({ section }) {
  const [page, setPage] = useState(1);
  const resource = useResource(`/api/instructor/${section}?page=${page}`);
  const titles = {
    paths: "Learning paths",
    students: "Learner progress",
    projects: "Project idea reviews",
  };
  return (
    <>
      <Header title={titles[section]}>
        Review your curriculum and the learning activity connected to your
        lessons.
      </Header>
      <ResourceState
        resource={resource}
        empty={resource.data && !resource.data.data.length}
      >
        <div className="learning-card-grid">
          {resource.data?.data.map((row) => (
            <section className="sp-panel" key={row.id}>
              <h2>{row.title ?? row.path?.title}</h2>
              {section === "paths" ? (
                <>
                  <p>{row.description}</p>
                  <p>
                    {row.skills?.length} skills · {row.enrollments_count}{" "}
                    enrollments
                  </p>
                  <details>
                    <summary>Required skills</summary>
                    <ul>
                      {row.skills?.map((s) => (
                        <li key={s.id}>{s.name}</li>
                      ))}
                    </ul>
                  </details>
                </>
              ) : section === "students" ? (
                <>
                  <p>{row.user?.name}</p>
                  <StatusPill value={row.status} />
                  <p>
                    {row.path_items_count} assigned lessons ·{" "}
                    {row.quiz_submissions_count} assessment attempts
                  </p>
                </>
              ) : (
                <>
                  <p>
                    {row.enrollment?.user?.name} · {row.enrollment?.path?.title}
                  </p>
                  <StatusPill value={row.status} />
                  <p className="learning-preserve-text">{row.description}</p>
                  <ProposalReview project={row} />
                  <Review
                    key={`${row.id}-${row.updated_at}`}
                    row={row}
                    onSaved={resource.refresh}
                  />
                </>
              )}
            </section>
          ))}
        </div>
        <Pagination data={resource.data} page={page} setPage={setPage} />
      </ResourceState>
    </>
  );
}
