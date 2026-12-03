import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import api from "../../services/api";
import TutorPanel from "../../tutor/TutorPanel";
import { Header, Notice } from "../../../components/ui/SharedUi";

export default function LessonRoute() {
  const { lessonId } = useParams();
  return <LessonPage key={lessonId} lessonId={lessonId} />;
}
function LessonPage({ lessonId }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const video = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(`/api/student/lessons/${lessonId}`, { signal: controller.signal })
      .then(({ data }) => setResult(data))
      .catch(() => {
        if (!controller.signal.aborted)
          setError("This lesson is unavailable or you do not have access.");
      });
    return () => controller.abort();
  }, [lessonId]);
  async function progress(completed = false) {
    setSaving(true);
    try {
      await api.put(`/api/student/lessons/${lessonId}/progress`, {
        position_seconds: Math.floor(
          video.current?.currentTime ?? result.position_seconds,
        ),
        completed,
      });
      if (completed)
        setResult((current) => ({
          ...current,
          completed_at: new Date().toISOString(),
        }));
      setError("");
    } catch {
      setError("Progress could not be saved. Please retry.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Link to="/dashboard/path">Back to learning path</Link>
      <Notice error>{error}</Notice>
      {!result && !error && <p role="status">Loading lesson…</p>}
      {result && (
        <>
          <Header title={result.lesson.title}>
            {result.lesson.description}
          </Header>
          <div className="sp-lesson-grid">
            <section className="sp-panel">
              {result.playback_url ? (
                <video
                  ref={video}
                  controls
                  playsInline
                  preload="metadata"
                  src={result.playback_url}
                  style={{ width: "100%" }}
                  onLoadedMetadata={() => {
                    video.current.currentTime = result.position_seconds;
                  }}
                  onPause={() => progress()}
                  onEnded={() => progress()}
                />
              ) : (
                <p>No video is available for this lesson.</p>
              )}
              <h2>Teaching notes</h2>
              <p style={{ whiteSpace: "pre-wrap" }}>
                {result.lesson.transcript ||
                  result.lesson.summary ||
                  "Teaching notes are not available."}
              </p>
              <button
                className="btn btn-primary"
                disabled={saving || Boolean(result.completed_at)}
                onClick={() => progress(true)}
              >
                {result.completed_at
                  ? "Completed"
                  : saving
                    ? "Saving…"
                    : "Mark lesson complete"}
              </button>
            </section>
            <TutorPanel
              key={lessonId}
              lessonId={lessonId}
              contentVersion={result.lesson.content_version}
              onSeek={(seconds) => {
                if (video.current && Number.isFinite(seconds) && seconds >= 0) {
                  video.current.currentTime = seconds;
                  video.current.play().catch(() => {});
                }
              }}
            />
          </div>
        </>
      )}
    </>
  );
}
