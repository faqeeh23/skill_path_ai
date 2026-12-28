import { faBookOpen } from "@fortawesome/free-solid-svg-icons";
import { useSearchParams } from "react-router";
import VideoUploader from "../../../components/VideoUploader/VideoUploader";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";
import LessonDetails from "../components/LessonDetails";

const statuses = [["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]];
const hasVerifiedVideo = ({ record, values }) => Boolean(record.video_public_id || values.video_public_id);
const fields = [
  { name: "title", label: "Title", required: true, maxLength: 255 },
  { name: "skill_id", label: "Skill", resource: "skills", required: true },
  { name: "instructor_id", label: "Instructor", resource: "users", filters: { role: "instructor" }, required: true },
  { name: "description", label: "Description", type: "textarea", maxLength: 15000 },
  { name: "difficulty_level", label: "Difficulty", choices: [["beginner", "Beginner"], ["intermediate", "Intermediate"], ["advanced", "Advanced"]] },
  { name: "duration_seconds", label: "Duration in seconds", type: "number", min: 1, readOnly: hasVerifiedVideo },
  {
    name: "lesson_video_upload", type: "hidden",
    render: ({ busy, change, options, update }) => <VideoUploader disabled={busy || !options}
      onPendingChange={(pending) => change("video_upload_pending", pending)}
      onUploadSuccess={(video) => {
        if (!video) return;
        update({
          video_public_id: video.video_public_id,
          duration_seconds: video.duration_seconds,
          video_url: null,
          video_upload_pending: false,
        });
      }} />,
  },
  { name: "video_url", label: "Cloudinary video URL", type: "url", maxLength: 255, editOnly: true, readOnly: hasVerifiedVideo },
  { name: "thumbnail_url", label: "Cloudinary thumbnail URL", type: "url", maxLength: 255, editOnly: true },
  { name: "transcript", label: "Transcript", type: "textarea", maxLength: 200000 },
  { name: "summary", label: "Summary", type: "textarea", maxLength: 10000 },
  { name: "status", label: "Publishing status", choices: statuses, initial: "draft", required: true },
];

export default function PlatformContent() {
  const [params, setParams] = useSearchParams();
  const status = statuses.find(([value]) => value === params.get("status"))?.[0] ?? "";
  const instructorId = params.get("instructor_id");
  const skillId = params.get("skill_id");
  return <RecordManager resource="lessons" title="Lessons" noun="lesson" icon={faBookOpen}
    createDefaults={skillId ? { skill_id: skillId } : undefined}
    description="Manage skill lessons, upload videos, and publish lesson content."
    fields={fields} columns={["Lesson", "Skill", "Instructor", "Processing", "Status"]}
    canSubmit={(values) => !values.video_upload_pending}
    toPayload={(data, values) => ({
      ...data,
      review_version: values.review_version,
      ...(values.video_public_id ? { video_public_id: values.video_public_id } : {}),
    })}
    filters={{ status: status || undefined, instructor_id: instructorId || undefined, skill_id: skillId || undefined }}
    filterControls={(resetPage) => <><label>Status <select value={status} onChange={(event) => {
      const next = new URLSearchParams(params);
      if (event.target.value) next.set("status", event.target.value);
      else next.delete("status");
      setParams(next, { replace: true });
      resetPage();
    }}><option value="">All statuses</option>{statuses.map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
      {skillId && <button className="btn btn-outline" onClick={() => { const next = new URLSearchParams(params); next.delete("skill_id"); setParams(next); resetPage(); }}>Show all skills</button>}
      {instructorId && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>Show all instructors</button>}</>}
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.skill?.name}</td><td>{row.instructor?.name}</td>
      <td><AdminStatus value={row.processing_status} label={row.processing_stage === "cancelled" ? "Stopped" : undefined} /></td><td><AdminStatus value={row.status} /></td></>}
    detailsLabel="Manage"
    details={(row, onProcessed) => <LessonDetails key={row.id} record={row} onProcessed={onProcessed} />}
  />;
}
