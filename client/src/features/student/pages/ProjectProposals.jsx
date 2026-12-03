import ProposalReview from "../../projects/ProposalReview";
import { useState } from "react";
import { Header, Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState, StatusPill } from "../../learning/components/FeatureUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
export default function ProjectProposals() {
  const resource = useResource("/api/student/project-proposals", 10000);
  const [form, setForm] = useState({ title: "", description: "" });
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await getCsrfCookie();
      await api.post("/api/student/project-proposals", form);
      setForm({ title: "", description: "" });
      setNotice({
        message: "Your project idea has been submitted for review.",
      });
      resource.refresh();
    } catch (failure) {
      setNotice({
        error: true,
        message:
          failure.response?.data?.message ?? "Unable to submit this idea.",
      });
    } finally {
      setBusy(false);
    }
  }
  const active = resource.data?.find((e) => e.status === "active");
  return (
    <>
      <Header title="Your project idea">
        Describe the problem you want to solve and the skills you will
        demonstrate.
      </Header>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      <ResourceState
        resource={resource}
        empty={resource.data && !resource.data.length}
      >
        {active && (
          <form className="sp-panel sp-form" onSubmit={save}>
            <h2>Propose an idea for {active.path?.title}</h2>
            <label>
              Project title
              <input
                required
                maxLength={150}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              Problem, approach, and required skills
              <textarea
                required
                minLength={30}
                maxLength={6000}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </label>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Submitting…" : "Submit project idea"}
            </button>
            <p>
              AI suggestions check the skills described in your idea. Your instructor
              makes the final review decision.
            </p>
          </form>
        )}
        {resource.data
          ?.filter((e) => e.project)
          .map((e) => (
            <section className="sp-panel" key={e.id}>
              <StatusPill value={e.project.status} />
              <h2>{e.project.title}</h2>
              <p>{e.path?.title}</p>
              <p className="learning-preserve-text">{e.project.description}</p>
              <ProposalReview project={e.project} />
              {e.project.ai_feedback && (
                <>
                  <h3>Review feedback</h3>
                  <p>{e.project.ai_feedback}</p>
                </>
              )}
            </section>
          ))}
      </ResourceState>
    </>
  );
}

