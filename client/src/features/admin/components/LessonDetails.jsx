import LessonProcessingState from "../../learning/components/LessonProcessingState";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { faClapperboard, faRotateRight, faVideo } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Icon, Notice } from "../../../components/ui/SharedUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { AdminStatus } from "./AdminData";
import "./LessonDetails.css";

const PROCESSING_LABELS = {
  uploaded: "Awaiting processing",
  transcribing: "Processing video",
  failed: "Processing failed",
  ready: "Ready",
};

function formatDuration(seconds) {
  if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return "Unknown";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const remainder = String(total % 60).padStart(2, "0");
  return [hours || null, minutes, remainder].filter((part) => part !== null).join(":");
}

export default function LessonDetails({ record, onProcessed }) {
  const [lesson, setLesson] = useState(record);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [failedPreview, setFailedPreview] = useState(null);
  const previewId = useId();
  const processingId = useId();
  const lessonUrl = "/api/admin/lessons/" + record.id;
  const status = lesson.processing_status;
  const processing = status === "transcribing";
  const hasVideo = Boolean(lesson.video_public_id || lesson.video_url || lesson.video_playback_url);
  const refreshList = useEffectEvent(() => onProcessed({ keepOpen: true }));

  useEffect(() => {
    if (!processing) return;
    const controller = new AbortController();
    let timer;

    async function check() {
      try {
        const { data } = await api.get(lessonUrl, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setLesson(data);
        setStatusUnavailable(false);
        if (data.processing_status !== "transcribing") {
          refreshList();
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
        setStatusUnavailable(true);
      }
      timer = setTimeout(check, 10000);
    }

    timer = setTimeout(check, 10000);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [lessonUrl, processing]);

  async function process() {
    setBusy(true);
    setError("");
    try {
      await getCsrfCookie();
      await api.post(lessonUrl + "/process");
      setLesson((previous) => ({ ...previous, status: "draft", processing_status: "transcribing" }));
      onProcessed({ keepOpen: true });
    } catch (failure) {
      setError(failure.response?.data?.message ?? "Unable to start video processing. Try again.");
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  let message = "Start processing to create the transcript and search index.";
  let action = "Process video";
  if (!hasVideo) {
    message = "Attach a video in the lesson editor to start processing.";
  } else if (processing) {
    message = "The transcript and search index are being prepared. This status updates automatically.";
  } else if (status === "failed") {
    message = "Processing stopped before completion. Retry to continue from the last saved step.";
    action = "Retry processing";
  } else if (status === "ready") {
    message = lesson.status === "published"
      ? "The video and transcript are available to learners."
      : "Review the video and transcript before publishing.";
    action = "Reprocess video";
  }

  const assignments = lesson.path_items_count ?? 0;
  const duration = formatDuration(lesson.duration_seconds);
  const playbackUrl = lesson.video_playback_url;
  const previewFailed = playbackUrl && playbackUrl === failedPreview;
  return (
    <div className="lesson-detail">
      <dl className="lesson-detail-facts">
        <div><dt>Skill</dt><dd>{lesson.skill?.name ?? "Unassigned"}</dd></div>
        <div><dt>Instructor</dt><dd>{lesson.instructor?.name ?? "Unassigned"}</dd></div>
        <div><dt>Difficulty</dt><dd className="lesson-detail-level">{lesson.difficulty_level ?? "Unassigned"}</dd></div>
        <div><dt>Learner assignments</dt><dd>{assignments}</dd></div>
      </dl>

      <div className="lesson-detail-grid">
        <section className="lesson-detail-media" aria-labelledby={previewId}>
          <div className="lesson-detail-section-heading">
            <h3 id={previewId}><Icon icon={faClapperboard} /> Video preview</h3>
            {duration !== "Unknown" && <span className="lesson-detail-duration" aria-label={"Duration " + duration}>{duration}</span>}
          </div>
          {playbackUrl && !previewFailed ? (
            <video className="lesson-detail-player" controls playsInline preload="metadata"
              aria-label={lesson.title + " video preview"} src={playbackUrl}
              poster={lesson.thumbnail_url || undefined} onError={() => setFailedPreview(playbackUrl)} />
          ) : (
            <div className="lesson-detail-no-video">
              <Icon icon={faVideo} />
              <span role={previewFailed ? "status" : undefined}>
                {hasVideo ? "The video preview is unavailable." : "No video attached"}
              </span>
              {previewFailed && <button type="button" className="btn btn-outline"
                onClick={() => setFailedPreview(null)}>Retry preview</button>}
            </div>
          )}
          {lesson.description && <p className="lesson-detail-description">{lesson.description}</p>}
          {lesson.summary && <section className="lesson-detail-summary"><h3>Summary</h3><p>{lesson.summary}</p></section>}
          {lesson.transcript && (
            <details className="lesson-detail-transcript">
              <summary>Read transcript</summary>
              <p dir="auto">{lesson.transcript}</p>
            </details>
          )}
        </section>

        <section className="lesson-detail-processing" aria-labelledby={processingId}>
          <div className="lesson-detail-section-heading">
            <h3 id={processingId}>Video processing</h3>
            <AdminStatus value={lesson.status} />
          </div>
          <div className="lesson-detail-progress" role="status">
            <p className="lesson-detail-state">
              {processing && <span className="admin-loading-indicator" aria-hidden="true" />}
              <AdminStatus value={processing ? "processing" : status}
                label={hasVideo ? PROCESSING_LABELS[status] : "No video"} />
            </p>
            <p>{message}</p>
          </div>
          {(lesson.content_version > 0 || lesson.pending_content_version > 0) && (
            <dl className="lesson-detail-versions">
              {lesson.content_version > 0 && <div><dt>Active version</dt><dd>{lesson.content_version}</dd></div>}
              {lesson.pending_content_version > 0 && <div><dt>{status === "failed" ? "Pending version" : "Preparing version"}</dt><dd>{lesson.pending_content_version}</dd></div>}
            </dl>
          )}
          {statusUnavailable && <p role="status">Status is temporarily unavailable. Checking again shortly.</p>}
          <LessonProcessingState lesson={lesson} showVersion={false} />
          <Notice error>{error}</Notice>
          {hasVideo && !processing && (
            <button type="button" className={status === "ready" ? "btn btn-outline" : "btn btn-primary"}
              disabled={busy} onClick={() => setConfirm(true)}>
              {status === "failed" || status === "ready" ? <Icon icon={faRotateRight} /> : <Icon icon={faVideo} />} {action}
            </button>
          )}
        </section>
      </div>
      {confirm && (
        <Confirm title={action + "?"} label={action} busy={busy} onConfirm={process} onCancel={() => setConfirm(false)}>
          {lesson.status === "published"
            ? "This moves the lesson back to draft while its video is processed."
            : "The lesson will stay in draft while the transcript and search index are prepared."}
        </Confirm>
      )}
    </div>
  );
}
