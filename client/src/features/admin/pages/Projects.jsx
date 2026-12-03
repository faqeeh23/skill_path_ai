import ProposalReview from "../../projects/ProposalReview";
import { useState } from "react";
import { faFolderOpen } from "@fortawesome/free-solid-svg-icons";
import { useSearchParams } from "react-router";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";

const statuses = [["proposed", "Proposed"], ["needs_changes", "Needs changes"], ["approved", "Approved"]];

export default function Projects() {
  const [status, setStatus] = useState("");
  const [params, setParams] = useSearchParams();
  const projectId = params.get("project_id");
  return <RecordManager resource="projects" title="Projects" noun="project" icon={faFolderOpen}
    description="Review enrollment projects and the results of submitted work."
    columns={["Project", "Student", "Learning path", "Submissions", "Status"]}
    filters={{ status: status || undefined, project_id: projectId || undefined }}
    filterControls={(resetPage) => <><label>Status <select value={status} onChange={(event) => { setStatus(event.target.value); resetPage(); }}>
      <option value="">All statuses</option>{statuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
    </select></label>{projectId && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>Show all projects</button>}</>}
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.enrollment?.user?.name}</td><td>{row.enrollment?.path?.title}</td>
      <td>{row.submissions_count}</td><td><AdminStatus value={row.status} /></td></>}
    details={(row) => <>
      <p>{row.description}</p>
      <ProposalReview project={row} />
      {row.ai_feedback && <section><h3>Instructor feedback</h3><p>{row.ai_feedback}</p></section>}
      <h3>Submissions</h3>
      {row.submissions.length ? <ul>{row.submissions.map((item) => <li key={item.id}>
        <p>{new Date(item.submitted_at).toLocaleString()} <AdminStatus value={item.status} /></p>
        <p>Repository <span className="admin-break-word">{item.repo_url}</span>{item.commit_sha && ` · ${item.commit_sha}`}</p>
        <p>Build {outcome(item.build_passed)} · Tests {outcome(item.tests_passed)}</p>
        {item.ai_summary && <p>{item.ai_summary}</p>}
      </li>)}</ul> : <p>No project submissions.</p>}
    </>}
  />;
}

function outcome(result) {
  if (result === null) return "pending";
  return result ? "passed" : "failed";
}
