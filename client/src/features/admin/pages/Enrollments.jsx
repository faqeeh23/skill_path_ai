import { useState } from "react";
import { faListCheck } from "@fortawesome/free-solid-svg-icons";
import { Link, useSearchParams } from "react-router";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";

export default function Enrollments() {
  const [status, setStatus] = useState("");
  const [params, setParams] = useSearchParams();
  const userId = params.get("user_id");
  const pathId = params.get("path_id");

  return <RecordManager resource="enrollments" title="Enrollments" noun="enrollment" icon={faListCheck}
    description="Monitor assigned lessons, assessment attempts, and project activity."
    filters={{ status: status || undefined, user_id: userId || undefined, path_id: pathId || undefined }}
    filterControls={(resetPage) => <>
      <label>Status <select value={status} onChange={(event) => {
        setStatus(event.target.value);
        resetPage();
      }}><option value="">All statuses</option><option value="active">Active</option><option value="paused">Paused</option></select></label>
      {(userId || pathId) && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>Clear linked filter</button>}
    </>}
    columns={["Student", "Learning path", "Enrolled", "Completed lessons", "Submitted assessments", "Status"]}
    cells={(row) => <><th scope="row">{row.user?.name}</th><td>{row.path?.title}</td>
      <td>{new Date(row.enrolled_at).toLocaleDateString()}</td><td>{row.completed_lessons_count} / {row.path_items_count}</td>
      <td>{row.completed_assessments_count}</td><td><AdminStatus value={row.status} /></td></>}
    details={(row) => <>
      <p>{row.user?.name} · {row.path?.title} <AdminStatus value={row.status} /></p>
      <h3>Assigned lessons</h3>
      {row.path_items.length ? <ol>{row.path_items.map((item) => <li key={item.id}>{item.lesson.title} ·
        {item.completed_at ? " Completed" : " Incomplete"}</li>)}</ol> : <p>No lessons assigned.</p>}
      <h3>Assessment attempts</h3>
      {row.quiz_submissions.length ? <ul>{row.quiz_submissions.map((submission) =>
        <li key={submission.id}>{submission.quiz.title} · {submission.submitted_at ? "Submitted" : "In progress"}</li>)}</ul> : <p>No assessment attempts.</p>}
      <h3>Project</h3>
      {row.project ? <p>{row.project.title} · <Link to={`/admin/projects?project_id=${row.project.id}`}>View project</Link></p> : <p>No project assigned.</p>}
    </>}
  />;
}
