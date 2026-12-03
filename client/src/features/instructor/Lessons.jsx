import LessonProcessingState from "../learning/components/LessonProcessingState";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Header, Notice, Confirm } from "../../components/ui/SharedUi";
import VideoUploader from "../../components/VideoUploader/VideoUploader";
import { useResource } from "../learning/hooks/useResource";
import {
  ResourceState,
  StatusPill,
  Pagination,
} from "../learning/components/FeatureUi";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";
const fresh = () => ({
  title: "",
  skill_id: "",
  description: "",
  summary: "",
  transcript: "",
  difficulty_level: "beginner",
  status: "draft",
  video_public_id: null,
});
export default function InstructorLessons({ resourcesOnly = false }) {
  const [params] = useSearchParams();
  const [page, setPage] = useState(1);
  const resource = useResource(`/api/instructor/lessons?page=${page}`, 10000);
  const skills = useResource("/api/instructor/skills");
  const [editing, setEditing] = useState(() =>
    params.has("new") ? fresh() : null,
  );
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [processing, setProcessing] = useState(null);
  const [filter, setFilter] = useState("");
  function change(key, value) {
    setEditing((current) => ({ ...current, [key]: value }));
  }
  async function edit(row) {
    setBusy(true);
    try {
      const { data } = await api.get(`/api/instructor/lessons/${row.id}`);
      setEditing(data);
      setNotice(null);
    } catch (failure) {
      setNotice({
        error: true,
        message:
          failure.response?.data?.message ?? "Unable to open this lesson.",
      });
    } finally {
      setBusy(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await getCsrfCookie();
      const data = Object.fromEntries(
        [
          "title",
          "skill_id",
          "description",
          "summary",
          "transcript",
          "difficulty_level",
          "status",
          "video_public_id",
          "video_url",
          "duration_seconds",
        ]
          .filter((key) => editing[key] !== undefined)
          .map((key) => [key, editing[key]]),
      );
      await (editing.id
        ? api.put(`/api/instructor/lessons/${editing.id}`, data)
        : api.post("/api/instructor/lessons", data));
      setEditing(null);
      resource.refresh();
      setNotice({ message: "Lesson saved." });
    } catch (failure) {
      setNotice({
        error: true,
        message:
          Object.values(failure.response?.data?.errors ?? {})[0]?.[0] ??
          failure.response?.data?.message ??
          "Unable to save this lesson.",
      });
    } finally {
      setBusy(false);
    }
  }
  async function process() {
    setBusy(true);
    try {
      await getCsrfCookie();
      const { data } = await api.post(
        `/api/instructor/lessons/${processing.id}/process`,
      );
      setNotice({ message: data.message });
      setProcessing(null);
      resource.refresh();
    } catch (failure) {
      setNotice({
        error: true,
        message:
          failure.response?.data?.message ?? "Unable to start processing.",
      });
    } finally {
      setBusy(false);
    }
  }
  const rows =
    resource.data?.data?.filter(
      (r) => !filter || r.processing_status === filter,
    ) ?? [];
  return (
    <>
      <Header
        title={resourcesOnly ? "Video and resources" : "Skills and lessons"}
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(fresh());
              setNotice(null);
            }}
          >
            Create lesson
          </button>
        }
      >
        Manage your lessons from video upload through processing, review, and
        publication.
      </Header>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {editing && (
        <form className="sp-panel sp-form learning-editor" onSubmit={save}>
          <h2>{editing.id ? "Review lesson" : "New lesson"}</h2>
          <div className="sp-form-grid">
            <label>
              Lesson title
              <input
                autoFocus
                required
                maxLength={255}
                value={editing.title}
                onChange={(e) => change("title", e.target.value)}
              />
            </label>
            <label>
              Skill
              <select
                required
                value={editing.skill_id}
                onChange={(e) => change("skill_id", e.target.value)}
              >
                <option value="">Choose skill</option>
                {skills.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Description
            <textarea
              value={editing.description ?? ""}
              onChange={(e) => change("description", e.target.value)}
            />
          </label>
          <VideoUploader
            disabled={busy}
            onPendingChange={setUploading}
            onUploadSuccess={(video) => {
              if (video)
                setEditing((current) => ({
                  ...current,
                  video_public_id: video.video_public_id,
                  video_url: null,
                  duration_seconds: video.duration_seconds,
                }));
            }}
          />
          {editing.video_playback_url && (
            <video
              className="learning-video"
              controls
              preload="metadata"
              src={editing.video_playback_url}
            />
          )}
          {editing.id && (
            <div className="learning-processing">
              <StatusPill value={editing.processing_status} />
              <span>
                Active version {editing.content_version ?? "Not indexed"}
              </span>
              <span>
                {editing.pending_content_version
                  ? `Processing version ${editing.pending_content_version}`
                  : ""}
              </span>
            </div>
          )}
          <label>
            Corrected transcript
            <textarea
              className="learning-transcript"
              value={editing.transcript ?? ""}
              onChange={(e) => change("transcript", e.target.value)}
            />
          </label>
          <label>
            Summary
            <textarea
              value={editing.summary ?? ""}
              onChange={(e) => change("summary", e.target.value)}
            />
          </label>
          <div className="sp-form-grid">
            <label>
              Difficulty
              <select
                value={editing.difficulty_level ?? "beginner"}
                onChange={(e) => change("difficulty_level", e.target.value)}
              >
                {["beginner", "intermediate", "advanced"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Publication
              <select
                value={editing.status}
                onChange={(e) => change("status", e.target.value)}
              >
                {["draft", "published", "archived"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <p>
            Saving a draft video starts processing automatically. Review the
            transcript before publishing.
          </p>
          <div className="sp-actions">
            <button className="btn btn-primary" disabled={busy || uploading}>
              {busy ? "Saving…" : "Save lesson"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="sp-toolbar">
        <label>
          Processing filter (this page)
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All stages</option>
            {["uploaded", "transcribing", "ready", "failed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button className="btn btn-outline" onClick={resource.refresh}>
          Refresh status
        </button>
      </div>
      <ResourceState resource={resource} empty={resource.data && !rows.length}>
        <div className="learning-card-grid">
          {rows.map((row) => (
            <section className="sp-panel" key={row.id}>
              <div className="learning-card-top">
                <StatusPill value={row.status} />
                <StatusPill value={row.processing_status} />
              </div>
              <h2>{row.title}</h2>
              <LessonProcessingState lesson={row} />
              <p>{row.skill?.name}</p>
              <p>
                {row.duration_seconds
                  ? `${Math.ceil(row.duration_seconds / 60)} minutes`
                  : "Duration not recorded"}
              </p>
              <div className="sp-actions">
                <button
                  className="btn btn-outline"
                  disabled={busy}
                  onClick={() => edit(row)}
                >
                  Review and edit
                </button>
                <button
                  className="btn btn-primary"
                  disabled={
                    busy ||
                    row.processing_status === "transcribing" ||
                    (!row.video_public_id && !row.video_url)
                  }
                  onClick={() => setProcessing(row)}
                >
                  {row.processing_status === "failed"
                    ? "Retry processing"
                    : "Process video"}
                </button>
              </div>
            </section>
          ))}
        </div>
        <Pagination data={resource.data} page={page} setPage={setPage} />
      </ResourceState>
      {processing && (
        <Confirm
          title="Process lesson video?"
          label="Start processing"
          busy={busy}
          onConfirm={process}
          onCancel={() => setProcessing(null)}
        >
          <p>
            Whisper transcription, transcript correction, and indexing run in
            the background. The lesson becomes a draft until you review and
            publish it.
          </p>
          {notice?.error && <Notice error>{notice.message}</Notice>}
        </Confirm>
      )}
    </>
  );
}
