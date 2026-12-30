import { useLanguage } from "../../../hooks/useLanguage";
import { ChevronDown, ListVideo } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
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
import { learningStep, videoTime } from "../learningStep";
import { lessonPlaylist } from "../lessonNavigation";
import { LessonCourseOutline, LessonPager, LessonPanelSwitch } from "../components/LessonCoursePanel";
import "./LessonPage.css";

export default function LessonRoute() {
  const { lessonId } = useParams();
  return <LessonPage key={lessonId} lessonId={lessonId} />;
}

export function NextLessonAction({ journey, lessonId, skillQuizzes }) {
  const { t } = useLanguage();
  const step = journey?.href && learningStep(journey, null, t);
  const repeat = step?.isLesson && String(journey.lesson_id) === String(lessonId);
  return (
    <div className="lesson-next-actions">
      {!step || repeat ? (
        <Link className="btn btn-outline" to="/dashboard/path">{t("View roadmap", "عرض خريطة التعلّم")}</Link>
      ) : (
        <Link className="btn btn-primary" to={step.href}>
          {step.isLesson ? t(`Next lesson · ${step.title}`, `الدرس التالي · ${step.title}`) : step.action}
        </Link>
      )}
      {skillQuizzes && !step?.href.startsWith("/dashboard/assessment") && (
        <Link className="btn btn-outline" to={skillQuizzes}>{t("Quizzes for this skill", "اختبارات المهارة")}</Link>
      )}
    </div>
  );
}

function LessonNotes({ url, version }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const notes = useResource(open ? url + "/transcript" : null);
  return (
    <details className="lesson-description lesson-notes" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{t("Transcript and summary", "نص الدرس وملخصه")} <ChevronDown size={17} aria-hidden="true" /></summary>
      {open && <ResourceState resource={notes}>
        {notes.data && (notes.data.content_version !== version
          ? <p role="alert">{t("Lesson updated. Reload to view the latest version.", "تغيّر الدرس. أعد تحميل الصفحة لعرض النسخة الأخيرة.")}</p>
          : <>
            {notes.data.summary && <><h2>{t("Summary", "الملخص")}</h2><p dir="auto">{notes.data.summary}</p></>}
            <h2>{t("Transcript", "نص الدرس")}</h2>
            <p dir="auto">{notes.data.transcript || t("No transcript is available yet.", "نص الدرس غير متاح حاليًا.")}</p>
          </>)}
      </ResourceState>}
    </details>
  );
}

function LessonPage({ lessonId }) {
  const { t } = useLanguage();
  const url = `/api/student/lessons/${lessonId}`;
  const resource = useResource(url);
  const result = resource.data;
  const locked = result?.access?.allowed === false;
  const { hash, state, search } = useLocation();
  const resumePlayback = new URLSearchParams(search).get("resume") === "1";
  const planResource = useResource(result ? "/api/student/paths" : null);
  const [panel, setPanel] = useState(() => hash === "#lesson-tutor" ? "tutor" : "curriculum");
  const sidePanel = useRef(null);
  function showTutor() {
    setPanel("tutor");
    requestAnimationFrame(() => {
      sidePanel.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
      document.getElementById("lesson-tutor-question")?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    if (hash !== "#lesson-tutor" || !result || locked) return;
    const frame = requestAnimationFrame(() => {
      setPanel("tutor");
      requestAnimationFrame(() => {
        sidePanel.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
        document.getElementById("lesson-tutor-question")?.focus({ preventScroll: true });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, result, locked]);
  const [completed, setCompleted] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  async function unlock() {
    setUnlocking(true);
    setUnlockError("");
    try {
      await getCsrfCookie();
      await api.post(`${url}/unlock`);
      resource.refresh();
      planResource.refresh();
    } catch (failure) {
      setUnlockError(
        failure.response?.data?.message ??
          t("Unable to unlock. No extra allowance is consumed by retrying.", "تعذّر فتح الدرس. لن تُخصم حصة إضافية عند إعادة المحاولة."),
      );
    } finally {
      setUnlocking(false);
    }
  }
  const [playbackError, setPlaybackError] = useState(false);
  const video = useRef(null);
  const progressQueue = useRef(Promise.resolve());
  const [saveState, setSaveState] = useState("");
  const [savedPosition, setSavedPosition] = useState(null);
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
  const playlist = lessonPlaylist(planResource.data, lessonId, isComplete);
  const activePanel = locked ? "curriculum" : panel;
  const saved = savedPosition ?? result?.position_seconds ?? 0;
  const next = useResource(isComplete ? "/api/student/journey" : null);
  const retryCompletion = useRef(false);

  function saveProgress(markComplete = false) {
    if (markComplete) setCompleting(true);
    const seconds = Math.floor(video.current?.currentTime ?? position.current);

    setSaveState(t("Saving progress…", "جارٍ حفظ التقدّم…"));
    progressQueue.current = progressQueue.current.then(async () => {
      try {
        await api.put(`${url}/progress`, {
          position_seconds: seconds,
          completed: markComplete,
        });
        if (markComplete) {
          retryCompletion.current = false;
          setCompleted(true);
          planResource.refresh();
        }
        setSavedPosition(seconds);
        setSaveState(t("Progress saved", "حُفظ تقدّمك"));
        setError("");
      } catch {
        if (markComplete) retryCompletion.current = true;
        setSaveState(t("Progress not saved", "لم يُحفظ التقدّم"));
        setError(t("Couldn’t save your progress. Try again.", "تعذّر حفظ تقدّمك. حاول مجددًا."));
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
    player.scrollIntoView({ block: "nearest", behavior: "instant" });
    player.focus({ preventScroll: true });
    player.play().catch(() => {});
  }

  function leaveVideo() {
    const player = video.current;
    if (!player || locked || completing) return;
    position.current = player.currentTime;
    if (!player.paused) player.pause();
    else if (Math.floor(player.currentTime) !== saved) saveProgress();
  }

  return (
    <div className="lesson-room">
      <div className="lesson-room-toolbar">
        <Link className="lesson-room-back" to="/dashboard/path" onClick={leaveVideo}><Icon icon={faArrowLeft} /> {t("Learning path", "مسار التعلّم")}</Link>
        {playlist.currentIndex >= 0 && <span className="lesson-current-count">{t("Video", "فيديو")} {playlist.currentIndex + 1} {t("of", "من")} {playlist.items.length}</span>}
        {result && <LessonPager playlist={playlist} leaving={leaveVideo} busy={completing}/>}
      </div>
      {state?.placementAttemptId && (
        <p className="sp-notice success" role="status">
          {t("Placement completed", "اكتمل تحديد المستوى")}{state.placementScore != null && ` · ${Math.round(state.placementScore * 100)}%`}. {state.expired && t("Time ended and your saved answers were scored. ", "انتهى الوقت وحُسبت نتيجة إجاباتك المحفوظة. ")}
          {t("Your personalized plan is ready.", "خطتك المخصّصة جاهزة.")}{" "}
          <Link to={`/dashboard/assessment?attempt=${state.placementAttemptId}`}>{t("Review result", "مراجعة النتيجة")}</Link>
        </p>
      )}
      <ResourceState resource={resource}>
        {result && (
          <>
            <header className="lesson-room-heading">
              <div>
                <h1 dir="auto">{result.lesson.title}</h1>
                <div className="lesson-heading-meta">
                  {result.lesson.duration_seconds > 0 && <span><Icon icon={faPlay} /> {videoTime(result.lesson.duration_seconds)} {t("video", "فيديو")}</span>}
                  {playlist.items[playlist.currentIndex]?.skill && <span>{playlist.items[playlist.currentIndex].skill}</span>}
                  {isComplete && <span className="lesson-heading-complete"><Icon icon={faCircleCheck} /> {t("Completed", "مكتمل")}</span>}
                </div>
              </div>
              <div className="lesson-heading-tools">
                <button type="button" className="btn btn-outline" onClick={() => {
                  setPanel("curriculum");
                  sidePanel.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
                }}><ListVideo size={17} aria-hidden="true" />{t("Course content", "محتوى المساق")}</button>
                {!locked && <button type="button" className="btn btn-outline lesson-room-tutor-link" onClick={showTutor}><Icon icon={faComments} /> {t("AI Tutor", "المدرّس الذكي")}</button>}
              </div>
            </header>
            <div className="lesson-room-layout">
            <div className="lesson-main-column">
            {locked ? (
              <section className="learning-next">
                <h2>{result.access.can_unlock ? t("Unlock this video", "افتح الفيديو") : t("This lesson is locked", "هذا الدرس مقفل")}</h2>
                <p>
                  {result.access.can_unlock
                    ? t(`You have ${result.access.remaining} trial unlocks left. This lesson uses one. You can replay it without using another.`, `عدد الدروس المتبقية في تجربتك ${result.access.remaining}. سيُخصم درس واحد عند فتحه، ويمكنك مشاهدته مجددًا دون خصم إضافي.`)
                    : t("Review your subscription to get access. Your progress is saved.", "راجع اشتراكك للوصول إلى الدرس. تقدّمك محفوظ.")}
                </p>
                <Notice error>{unlockError}</Notice>
                {result.access.can_unlock ? (
                  <button
                    className="btn btn-accent"
                    disabled={unlocking}
                    onClick={unlock}
                  >
                    {unlocking ? t("Unlocking…", "جارٍ الفتح…") : t("Unlock this trial lesson", "فتح الدرس ضمن التجربة")}
                  </button>
                ) : (
                  <Link className="btn btn-accent" to="/dashboard/billing">
                    {t("Review access or upgrade", "مراجعة الاشتراك أو الترقية")}
                  </Link>
                )}
                {isComplete && next.data && <NextLessonAction journey={next.data.journey} lessonId={lessonId} />}
              </section>
            ) : (
              <section
                className="lesson-player"
                aria-label={t("Lesson video and progress", "فيديو الدرس والتقدّم")}
              >
                {result.playback_url ? (
                  <video
                    ref={video}
                    controls
                    playsInline
                    preload="metadata"
                    src={result.playback_url}
                    aria-label={t(`Lesson video for ${result.lesson.title}`, `فيديو الدرس ${result.lesson.title}`)}
                    onLoadedMetadata={(event) => {
                      const player = event.currentTarget;
                      if ((!isComplete || resumePlayback) && !player.currentTime && saved > 0 && saved < player.duration) {
                        player.currentTime = saved;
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
                    onEnded={() => {
                      if (!isComplete && !completing) saveProgress(true);
                    }}
                    onError={() => setPlaybackError(true)}
                  />
                ) : (
                  <div className="lesson-player-empty">
                    <Icon icon={faPlay} />
                    <p>{t("No video is available for this lesson.", "لا يوجد فيديو متاح لهذا الدرس.")}</p>
                  </div>
                )}
                {playbackError && (
                  <div className="lesson-player-error">
                    <Notice error>{t("The video couldn’t load.", "تعذّر تحميل الفيديو.")}</Notice>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setPlaybackError(false);
                        video.current?.load();
                      }}
                    >
                      {t("Retry video", "أعد تحميل الفيديو")}
                    </button>
                  </div>
                )}
                <div className="lesson-player-footer">
                  <div className="lesson-playback-info">
                  <span
                    role="status"
                    className="lesson-player-status"
                    data-completed={isComplete}
                  >
                    {isComplete ? (
                      <>
                        <span className={completed ? "completion-mark" : ""}>
                          <Icon icon={faCircleCheck} />
                        </span> {t("Lesson completed", "اكتمل الدرس")}
                      </>
                    ) : (
                      result.playback_url && !playbackError ? t("In progress", "قيد التعلّم") : t("Lesson incomplete", "الدرس غير مكتمل")
                    )}
                  </span>
                  {result.playback_url && !playbackError && !isComplete && (
                    <div className="lesson-save-detail">
                      <span>{saveState || (saved > 0 ? t("Saved position", "موضع التوقف") : t("Your progress saves automatically", "يُحفظ تقدّمك تلقائيًا"))}
                        {saved > 0 && ` · ${videoTime(saved)}`}</span>
                      {saved > 0 && <button type="button" onClick={() => {
                        video.current.currentTime = 0;
                        position.current = 0;
                        saveProgress();
                        video.current.focus();
                      }}>{t("Start over", "شاهد من البداية")}</button>}
                    </div>
                  )}
                  </div>
                  {isComplete ? (
                    next.loading ? <span role="status">{t("Checking your plan…", "جارٍ التحقق من الخطة…")}</span>
                      : next.error ? <button className="btn btn-outline" onClick={next.refresh}>{t("Retry loading your plan", "إعادة تحميل خطتك")}</button>
                      : <NextLessonAction journey={next.data?.journey} lessonId={lessonId} skillQuizzes={result.skill_quizzes_href} />
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={completing || !result.playback_url || playbackError}
                      onClick={() => saveProgress(true)}
                    >
                      {completing ? t("Saving...", "جارٍ الحفظ…") : t("Mark complete", "تحديد كمكتمل")}
                    </button>
                  )}
                </div>
                {error && (
                  <div className="lesson-player-error">
                    <Notice error>{error}</Notice>
                    <button
                      className="btn btn-outline"
                      onClick={() => saveProgress(retryCompletion.current)}
                    >
                      {t("Retry saving", "إعادة محاولة الحفظ")}
                    </button>
                  </div>
                )}
              </section>
            )}
              {!locked && <LessonNotes url={url} version={result.lesson.content_version} />}
              {result.lesson.description && <details className="lesson-description">
                <summary>{t("About this lesson & source attribution", "عن الدرس ومصادره")} <ChevronDown size={17} aria-hidden="true" /></summary>
                <p dir="auto">{result.lesson.description}</p>
              </details>}
            </div>
            <aside ref={sidePanel} className="lesson-side-panel" data-panel={activePanel} aria-label={t("Course content and AI tutor", "محتوى المساق والمدرّس الذكي")}>
              <LessonPanelSwitch panel={activePanel} locked={locked} onChange={setPanel}/>
              <div id="lesson-course-panel" className="lesson-side-content" hidden={activePanel !== "curriculum"}>
                <LessonCourseOutline playlist={playlist} lessonId={lessonId} resource={planResource} leaving={leaveVideo}/>
              </div>
              {!locked && <div id="lesson-tutor-panel" className="lesson-side-content" hidden={activePanel !== "tutor"}>
                <TutorPanel lessonId={lessonId} contentVersion={result.lesson.content_version}
                  hasVideo={Boolean(result.playback_url) && !playbackError} canAsk={!locked} onSeek={seekToCitation}/>
              </div>}
            </aside>
            </div>
          </>
        )}
      </ResourceState>
    </div>
  );
}
