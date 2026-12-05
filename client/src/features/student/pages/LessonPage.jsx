import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import {
  faArrowLeft,
  faCircleCheck,
  faComments,
  faPlay,
} from "@fortawesome/free-solid-svg-icons";
import { Icon, Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import TutorPanel from "../../tutor/TutorPanel";
import "./LessonPage.css";

export default function LessonRoute() {
  const { lessonId } = useParams();
  return <LessonPage key={lessonId} lessonId={lessonId} />;
}

function LessonPage({ lessonId }) {
  const url = `/api/student/lessons/${lessonId}`;
  const resource = useResource(url);
  const result = resource.data;
  const [completed, setCompleted] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  async function unlock() {
    setUnlocking(true);
    setError("");
    try {
      await getCsrfCookie();
      await api.post(`${url}/unlock`);
      resource.refresh();
    } catch (failure) {
      setError(
        failure.response?.data?.message ??
          "Unable to unlock. No extra allowance is consumed by retrying.",
      );
    } finally {
      setUnlocking(false);
    }
  }
  const [playbackError, setPlaybackError] = useState(false);
  const video = useRef(null);
  const progressQueue = useRef(Promise.resolve());
  const [saveState, setSaveState] = useState("");
  const lastSaved = useRef(0);
  const position = useRef(0);
  useEffect(() => {
    function saveOnLeave() {
      const token = document.cookie
        .split("; ")
        .find((cookie) => cookie.startsWith("XSRF-TOKEN="))
        ?.slice(11);
      if (!token || !position.current) return;
      const target = new URL(
        `${url}/progress`,
        api.defaults.baseURL || window.location.origin,
      );
      void fetch(target, {
        method: "PUT",
        credentials: "include",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-XSRF-TOKEN": decodeURIComponent(token),
        },
        body: JSON.stringify({
          position_seconds: Math.floor(position.current),
        }),
      }).catch(() => {});
    }
    window.addEventListener("pagehide", saveOnLeave);
    return () => {
      window.removeEventListener("pagehide", saveOnLeave);
      saveOnLeave();
    };
  }, [url]);
  const isComplete = completed || Boolean(result?.completed_at);

  function saveProgress(markComplete = false) {
    if (markComplete) setCompleting(true);
    const position = Math.floor(
      video.current?.currentTime ?? result.position_seconds ?? 0,
    );

    setSaveState("Saving progress…");
    progressQueue.current = progressQueue.current.then(async () => {
      try {
        await api.put(`${url}/progress`, {
          position_seconds: position,
          completed: markComplete,
        });
        if (markComplete) setCompleted(true);
        setSaveState("Progress saved");
        setError("");
      } catch {
        setSaveState("Progress not saved");
        setError("Couldn’t save your progress. Try again.");
      } finally {
        if (markComplete) setCompleting(false);
      }
    });
  }

  function seekToCitation(seconds) {
    const player = video.current;
    if (!player || !Number.isFinite(seconds) || seconds < 0) return;
    player.currentTime = Number.isFinite(player.duration)
      ? Math.min(seconds, player.duration)
      : seconds;
    if (window.matchMedia("(max-width: 900px)").matches) {
      player.scrollIntoView({ block: "nearest" });
      player.focus({ preventScroll: true });
    }
    player.play().catch(() => {});
  }

  return (
    <div className="lesson-room">
      <Link className="lesson-room-back" to="/dashboard/path">
        <Icon icon={faArrowLeft} /> Back to learning path
      </Link>
      <ResourceState resource={resource}>
        {result && (
          <>
            <header className="lesson-room-heading">
              <div>
                <h1 dir="auto">{result.lesson.title}</h1>
                {result.lesson.description && (
                  <p dir="auto">{result.lesson.description}</p>
                )}
              </div>
              <a
                className="btn btn-outline lesson-room-tutor-link"
                href="#lesson-tutor"
              >
                <Icon icon={faComments} /> Ask the tutor
              </a>
            </header>
            {result.access && !result.access.allowed && (
              <section className="learning-next">
                <h2>Lesson access</h2>
                <p>
                  {result.access.can_unlock
                    ? `You have ${result.access.remaining} distinct lesson unlocks remaining across your account. Unlocking this lesson uses one; replaying it does not use another.`
                    : "This lesson is locked by your current learning-access allowance. Your recorded history is preserved."}
                </p>
                {result.access.can_unlock ? (
                  <button
                    className="btn btn-accent"
                    disabled={unlocking}
                    onClick={unlock}
                  >
                    {unlocking ? "Unlocking…" : "Unlock this trial lesson"}
                  </button>
                ) : (
                  <Link className="btn btn-accent" to="/dashboard/billing">
                    Review access or upgrade
                  </Link>
                )}
              </section>
            )}
            <div className="lesson-room-layout">
              <section
                className="lesson-player"
                aria-label="Lesson video and progress"
              >
                {result.playback_url ? (
                  <video
                    ref={video}
                    controls
                    playsInline
                    preload="metadata"
                    src={result.playback_url}
                    aria-label={`Lesson video for ${result.lesson.title}`}
                    onLoadedMetadata={(event) => {
                      const player = event.currentTarget;
                      if (!player.currentTime && result.position_seconds > 0) {
                        player.currentTime = Math.min(
                          player.duration || Infinity,
                          result.position_seconds,
                        );
                      }
                      setPlaybackError(false);
                    }}
                    onTimeUpdate={(event) => {
                      position.current = event.currentTarget.currentTime;
                      if (
                        Date.now() - lastSaved.current >= 15000 &&
                        !event.currentTarget.paused
                      ) {
                        lastSaved.current = Date.now();
                        saveProgress();
                      }
                    }}
                    onPause={(event) => {
                      if (!event.currentTarget.ended) saveProgress();
                    }}
                    onEnded={() => saveProgress()}
                    onError={() => setPlaybackError(true)}
                  />
                ) : (
                  <div className="lesson-player-empty">
                    <Icon icon={faPlay} />
                    <p>No video is available for this lesson.</p>
                  </div>
                )}
                {playbackError && (
                  <div className="lesson-player-error">
                    <Notice error>The video couldn’t load.</Notice>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setPlaybackError(false);
                        video.current?.load();
                      }}
                    >
                      Retry video
                    </button>
                  </div>
                )}
                <div className="lesson-player-footer">
                  <span
                    role="status"
                    className="lesson-player-status"
                    data-completed={isComplete}
                  >
                    {isComplete ? (
                      <>
                        <Icon icon={faCircleCheck} /> Lesson completed
                      </>
                    ) : (
                      "Lesson progress"
                    )}
                  </span>
                  {isComplete ? (
                    <Link className="btn btn-outline" to="/dashboard/path">
                      Continue learning
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={completing || result.access?.allowed === false}
                      onClick={() => saveProgress(true)}
                    >
                      {completing ? "Saving…" : "Mark lesson complete"}
                    </button>
                  )}
                </div>
                <p role="status">{saveState}</p>
                {error && (
                  <div className="lesson-player-error">
                    <Notice error>{error}</Notice>
                    <button
                      className="btn btn-outline"
                      onClick={() => saveProgress()}
                    >
                      Retry saving
                    </button>
                  </div>
                )}
                {result.access?.allowed !== false && (
                  <Transcript lessonId={lessonId} />
                )}
              </section>
              <TutorPanel
                lessonId={lessonId}
                contentVersion={result.lesson.content_version}
                hasVideo={Boolean(result.playback_url) && !playbackError}
                canAsk={result.access?.allowed !== false}
                onSeek={seekToCitation}
              />
            </div>
          </>
        )}
      </ResourceState>
    </div>
  );
}

function Transcript({ lessonId }) {
  const [open, setOpen] = useState(false);
  const resource = useResource(
    open ? `/api/student/lessons/${lessonId}/transcript` : null,
  );
  return (
    <details
      className="learning-transcript"
      id="lesson-transcript"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Read the lesson transcript</summary>
      {open && (
        <ResourceState resource={resource}>
          <p>
            {resource.data?.transcript ||
              "A readable transcript is not available for this lesson version."}
          </p>
        </ResourceState>
      )}
    </details>
  );
}
