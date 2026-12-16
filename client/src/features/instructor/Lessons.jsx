import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Confirm, Header, Notice } from "../../components/ui/SharedUi";
import VideoUploader from "../../components/VideoUploader/VideoUploader";
import LessonProcessingState from "../learning/components/LessonProcessingState";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState, StatusPill } from "../learning/components/FeatureUi";
import { InstructorFilters, InstructorPagination } from "./InstructorUi";
import { useInstructorList } from "./useInstructorList";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";

const draft = {
  title: "",
  skill_id: "",
  description: "",
  summary: "",
  transcript: "",
  difficulty_level: "beginner",
  status: "draft",
  video_public_id: null,
};

const lessonFields = Object.keys(draft).concat("video_url", "duration_seconds");
const lessonFilters = [
  ["", "All lessons"], ["ready", "Ready to publish"], ["draft", "Drafts"],
  ["published", "Published"], ["archived", "Archived"],
];
const videoFilters = [
  ["", "All videos"], ["processing", "Processing"], ["failed", "Failed"],
  ["uploaded", "Waiting to process"], ["ready", "Ready to publish"],
];

function failureMessage(failure, fallback) {
  return Object.values(failure.response?.data?.errors ?? {})[0]?.[0]
    ?? failure.response?.data?.message ?? fallback;
}

function LessonEditor({ lesson, onClose, onSaved }) {
  const skills = useResource("/api/instructor/skills");
  const [editing, setEditing] = useState(lesson);
  const [uploadPending, setUploadPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef(null);
  const replacingVideo = editing.video_public_id !== lesson.video_public_id;
  const processing = Boolean(lesson.pending_content_version) && !replacingVideo;
  const processingFailed = processing && lesson.processing_status === "failed";
  const hasVideo = Boolean(editing.video_public_id || editing.video_url);
  const canPublish = hasVideo && !processing && !replacingVideo && Boolean(editing.transcript?.trim());
  const published = lesson.status === "published";

  useEffect(() => {
    heading.current?.querySelector("h1")?.focus();
  }, []);

  function change(field, value) {
    setEditing((current) => ({ ...current, [field]: value }));
  }

  async function save(event) {
    event.preventDefault();
    if (busy || uploadPending || skills.loading) return;
    setError("");
    setBusy(true);
    const status = event.nativeEvent.submitter?.value || (published && !replacingVideo ? "published" : editing.status);
    const payload = Object.fromEntries(lessonFields.filter((field) => editing[field] !== undefined).map((field) => [field, editing[field]]));
    try {
      await getCsrfCookie();
      const { data } = await (lesson.id
        ? api.put(`/api/instructor/lessons/${lesson.id}`, { ...payload, status })
        : api.post("/api/instructor/lessons", { ...payload, status }));
      onSaved(data);
    } catch (failure) {
      setError(failureMessage(failure, "Unable to save the lesson. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="instructor-editor-heading" ref={heading}>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>Back to lessons</button>
        <h1 tabIndex={-1}>{lesson.id ? lesson.title : "New lesson"}</h1>
        {lesson.id && <StatusPill value={lesson.status} />}
      </div>
      <form className="sp-form instructor-editor" onSubmit={save}>
        <div className="instructor-editor-grid">
          <div className="instructor-editor-main">
            <section className="sp-panel sp-form">
              <h2>Lesson details</h2>
              <label>Title<input required disabled={processing} maxLength={255} value={editing.title} onChange={(e) => change("title", e.target.value)} /></label>
              <div className="sp-form-grid">
                <label>Skill<select required disabled={processing || skills.loading} value={editing.skill_id} onChange={(e) => change("skill_id", e.target.value)}>
                  <option value="">{skills.loading ? "Loading skills…" : "Choose a skill"}</option>
                  {skills.data?.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
                </select></label>
                <label>Difficulty<select value={editing.difficulty_level ?? "beginner"} onChange={(e) => change("difficulty_level", e.target.value)}>
                  <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
                </select></label>
              </div>
              {skills.error && <Notice error>{skills.error}</Notice>}
              {skills.error && <button type="button" className="btn btn-outline" onClick={skills.refresh}>Reload skills</button>}
              <label>Description<textarea rows={3} maxLength={15000} value={editing.description ?? ""} onChange={(e) => change("description", e.target.value)} /></label>
            </section>
            <section className="sp-panel sp-form">
              <h2>Video</h2>
              {lesson.video_playback_url && !replacingVideo && <video className="learning-video instructor-video" controls preload="none" src={lesson.video_playback_url} aria-label="Current lesson video" />}
              <VideoUploader
                disabled={busy}
                uploadOnSelect
                onPendingChange={setUploadPending}
                onUploadSuccess={(video) => setEditing((current) => ({
                  ...current,
                  video_public_id: video.video_public_id,
                  video_url: null,
                  duration_seconds: video.duration_seconds,
                  status: "draft",
                }))}
              />
            </section>
            {lesson.id && !replacingVideo && (
              <section className="sp-panel sp-form" aria-label="Lesson transcript">
                <h2>Transcript and summary</h2>
                {processing ? <LessonProcessingState lesson={lesson} showVersion={false} /> : <>
                  <label>Corrected transcript<textarea rows={9} maxLength={200000} value={editing.transcript ?? ""} onChange={(e) => change("transcript", e.target.value)} /></label>
                  <label>Summary<textarea rows={3} maxLength={10000} value={editing.summary ?? ""} onChange={(e) => change("summary", e.target.value)} /></label>
                </>}
              </section>
            )}
            {!lesson.id && <details className="sp-panel">
              <summary>Add an existing transcript or summary</summary>
              <div className="sp-form instructor-transcript-fields">
                <label>Transcript<textarea rows={5} maxLength={200000} value={editing.transcript} onChange={(e) => change("transcript", e.target.value)} /></label>
                <label>Summary<textarea rows={3} maxLength={10000} value={editing.summary} onChange={(e) => change("summary", e.target.value)} /></label>
              </div>
            </details>}
          </div>
          <aside className="sp-panel instructor-editor-aside">
            <div className="instructor-publish-heading">
              <h2>Publishing</h2>
              <StatusPill value={replacingVideo ? "draft" : lesson.status} />
            </div>
            {processingFailed ? <p>Video processing failed. <Link to="/instructor/resources?filter=failed">Review and retry</Link>.</p>
              : processing ? <p>Processing is running in the background. <Link to="/instructor/resources?filter=processing">Track progress</Link>.</p>
              : replacingVideo || !lesson.id ? <p>Attach a video and save the draft to start processing. You can continue working while it runs.</p>
                : canPublish && !published ? <p>Review the transcript, then publish the lesson to make it available to learners.</p>
                  : !published && <p>Add a video and a transcript before publishing.</p>}
            {lesson.id && <label>Lesson visibility<select value={editing.status} onChange={(e) => change("status", e.target.value)}>
              <option value="draft">Draft</option>
              {published && !replacingVideo && <option value="published">Published</option>}
              <option value="archived" disabled={replacingVideo}>Archived</option>
            </select></label>}
            <div className="sp-actions">
              <button className={canPublish && !published && editing.status !== "archived" ? "btn btn-outline" : "btn btn-primary"} value={editing.status} disabled={busy || uploadPending || skills.loading}>
                {busy ? "Saving…" : editing.status === "draft" ? "Save draft" : "Save changes"}
              </button>
              {canPublish && !published && editing.status !== "archived" && <button className="btn btn-primary" value="published" disabled={busy || uploadPending || skills.loading}>Publish lesson</button>}
            </div>
            {error && <Notice error>{error}</Notice>}
          </aside>
        </div>
      </form>
    </div>
  );
}

function LoadLessonEditor({ id, onClose, onSaved }) {
  const detail = useResource(`/api/instructor/lessons/${id}`);
  return <>
    {(detail.loading || detail.error) && <button type="button" className="btn btn-outline" onClick={onClose}>Back to lessons</button>}
    <ResourceState resource={detail}>
      {detail.data && <LessonEditor lesson={detail.data} onClose={onClose} onSaved={onSaved} />}
    </ResourceState>
  </>;
}

export default function InstructorLessons({ resourcesOnly = false }) {
  const list = useInstructorList("lessons", { filterName: "stage", ...(resourcesOnly && { videos: 1 }) });
  const editId = list.params.get("edit") ?? "";
  const id = /^\d+$/.test(editId) ? editId : null;
  const creating = list.params.has("new");
  const editing = Boolean(id || creating);
  const resource = useResource(editing ? null : list.url, 10000);
  const [notice, setNotice] = useState(null);
  const [processing, setProcessing] = useState(null);
  const [busy, setBusy] = useState(false);

  function close() {
    list.setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("edit");
      next.delete("new");
      return next;
    });
  }

  function saved(lesson) {
    close();
    setNotice({
      message: lesson.status === "published" ? "Lesson published." : lesson.processing_status === "transcribing" ? "Draft saved. Video processing has started." : "Lesson saved.",
      lesson,
    });
  }

  async function process() {
    if (busy || !processing) return;
    setBusy(true);
    try {
      await getCsrfCookie();
      const { data } = await api.post(`/api/instructor/lessons/${processing.id}/process`);
      setNotice({ message: data.message });
      setProcessing(null);
      resource.refresh();
    } catch (failure) {
      setNotice({ error: true, message: failureMessage(failure, "Unable to start video processing.") });
    } finally {
      setBusy(false);
    }
  }

  function editLink(row) {
    const next = new URLSearchParams(list.params);
    next.set("edit", row.id);
    return `?${next}`;
  }

  if (creating) return <LessonEditor key="new" lesson={draft} onClose={close} onSaved={saved} />;
  if (id) return <LoadLessonEditor key={id} id={id} onClose={close} onSaved={saved} />;

  const rows = resource.data?.data ?? [];
  const filtered = Boolean(list.filter || list.search);
  return (
    <>
      <Header title={resourcesOnly ? "Video processing" : "Lessons"} action={
        <Link className={resourcesOnly ? "btn btn-outline" : "btn btn-primary"} to="/instructor/lessons?new=1">New lesson</Link>
      }>
        {resourcesOnly ? "Track transcripts and retry videos that need attention." : "Create lessons, review transcripts, and publish when ready."}
      </Header>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {notice?.lesson?.status === "published" && <Link className="instructor-followup" to={`/instructor/quizzes?generate=1&skill=${notice.lesson.skill_id}`}>Generate an assessment for this skill</Link>}
      {notice?.lesson?.processing_status === "transcribing" && <Link className="instructor-followup" to="/instructor/resources?filter=processing">Track video processing</Link>}
      <InstructorFilters list={list} searchLabel="Search lesson titles" options={resourcesOnly ? videoFilters : lessonFilters} refresh={resourcesOnly ? resource.refresh : undefined} />
      <ResourceState resource={resource}>
        <section className="instructor-list" aria-label={resourcesOnly ? "Videos" : "Lessons"}>
          <div className="instructor-list-heading"><h2>{resourcesOnly ? "Lesson videos" : "Your lessons"}</h2><span>{resource.data?.total ?? 0} results</span></div>
          {rows.map((row) => {
            const processingActive = row.processing_status === "transcribing";
            const failed = row.processing_status === "failed";
            const ready = row.status === "draft" && row.processing_status === "ready";
            const canProcess = !processingActive && Boolean(row.video_public_id || row.video_url);
            const showProcess = canProcess && (resourcesOnly || failed || row.processing_status === "uploaded");
            return (
              <article className="instructor-row instructor-record-row" key={row.id}>
                <div>
                  <h3><Link to={editLink(row)}>{row.title}</Link></h3>
                  <div className="instructor-meta">
                    <span>{row.skill?.name}</span>
                    {row.duration_seconds > 0 && <span>{Math.floor(row.duration_seconds / 60)}:{String(row.duration_seconds % 60).padStart(2, "0")}</span>}
                  </div>
                  {(processingActive || failed) && <LessonProcessingState lesson={row} showVersion={false} />}
                </div>
                <div className="instructor-meta instructor-record-status">
                  <StatusPill value={ready ? "ready" : row.status} label={ready ? "Ready to publish" : undefined} />
                  {(resourcesOnly || processingActive || failed) && !ready && <StatusPill value={row.processing_status} label={processingActive ? "Processing" : undefined} />}
                </div>
                <div className="instructor-row-actions">
                  {showProcess && <button type="button" className="btn btn-outline" onClick={() => { setNotice(null); setProcessing(row); }}>
                    {failed ? "Retry processing" : row.processing_status === "ready" ? "Reprocess" : "Process video"}
                  </button>}
                  <Link className={ready ? "btn btn-primary" : "btn btn-outline"} to={editLink(row)}>{ready ? "Review transcript" : "Edit lesson"}</Link>
                </div>
              </article>
            );
          })}
          {rows.length === 0 && <div className="instructor-empty">
            <h3>{filtered ? "No matching results" : resourcesOnly ? "No lesson videos yet" : "No lessons yet"}</h3>
            <p>{filtered ? "Try another search or filter." : resourcesOnly ? "Attach a video to a lesson to track its progress here." : "Create your first lesson to start building your content."}</p>
            {!filtered && <Link className="btn btn-primary" to="/instructor/lessons?new=1">New lesson</Link>}
          </div>}
        </section>
        <InstructorPagination data={resource.data} page={list.page} setPage={list.setPage} />
      </ResourceState>
      {processing && <Confirm title={`Process ${processing.title}?`} label="Start processing" busy={busy} onConfirm={process} onCancel={() => setProcessing(null)}>
        <p>Video processing runs in the background. The lesson will be a draft until you review its transcript and publish it.</p>
        {notice?.error && <Notice error>{notice.message}</Notice>}
      </Confirm>}
    </>
  );
}
