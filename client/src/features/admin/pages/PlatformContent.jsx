import { useState } from "react";
import { faBookOpen } from "@fortawesome/free-solid-svg-icons";
import { useSearchParams } from "react-router";
import RecordManager from "../components/RecordManager";

const statuses = [["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]];
const fields = [
  { name: "title", label: "Title", required: true, maxLength: 255 },
  { name: "skill_id", label: "Skill", resource: "skills", required: true },
  { name: "instructor_id", label: "Instructor", resource: "users", filters: { role: "instructor" }, required: true },
  { name: "description", label: "Description", type: "textarea", maxLength: 15000 },
  { name: "difficulty_level", label: "Difficulty", choices: [["beginner", "Beginner"], ["intermediate", "Intermediate"], ["advanced", "Advanced"]] },
  { name: "duration_seconds", label: "Duration in seconds", type: "number", min: 1 },
  { name: "video_url", label: "Cloudinary video URL", type: "url", maxLength: 255 },
  { name: "thumbnail_url", label: "Cloudinary thumbnail URL", type: "url", maxLength: 255 },
  { name: "transcript", label: "Transcript", type: "textarea", maxLength: 200000 },
  { name: "summary", label: "Summary", type: "textarea", maxLength: 10000 },
  { name: "status", label: "Publishing status", choices: statuses, initial: "draft", required: true },
];

export default function PlatformContent() {
  const [status, setStatus] = useState("");
  const [params, setParams] = useSearchParams();
  const instructorId = params.get("instructor_id");
  return <RecordManager resource="lessons" title="Lessons" noun="lesson" icon={faBookOpen}
    description="Manage skill lessons, instructors, video references, and publishing."
    fields={fields} columns={["Lesson", "Skill", "Instructor", "Processing", "Status"]}
    filters={{ status: status || undefined, instructor_id: instructorId || undefined }}
    filterControls={(resetPage) => <><label>Status <select value={status} onChange={(event) => {
      setStatus(event.target.value);
      resetPage();
    }}><option value="">All statuses</option>{statuses.map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
      {instructorId && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>Show all instructors</button>}</>}
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.skill?.name}</td><td>{row.instructor?.name}</td>
      <td>{row.processing_status}</td><td>{row.status}</td></>}
    details={(row) => <>
      <p>{row.description || "No description."}</p>
      <p>{row.difficulty_level ?? "Difficulty unassigned"} · {row.duration_seconds ?? "Unknown"} seconds · {row.path_items_count} learner assignments</p>
      {row.video_url && /^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\//i.test(row.video_url)
        && <video controls preload="metadata" aria-label={row.title} src={row.video_url} />}
      {row.summary && <p>{row.summary}</p>}
      {row.transcript && <details><summary>Transcript</summary><p>{row.transcript}</p></details>}
    </>}
  />;
}
