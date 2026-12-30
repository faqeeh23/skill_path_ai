import { useLanguage } from "../../../hooks/useLanguage";
import LessonProcessingState from "../../learning/components/LessonProcessingState";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { faBoxArchive, faClapperboard, faRotateRight, faStop, faTrash, faVideo } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Icon, Notice } from "../../../components/ui/SharedUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import { adminError } from "../services/adminService";
import { AdminStatus } from "./AdminData";
import "./LessonDetails.css";

const processingLabels = (t) => ({
  uploaded: t("Awaiting processing", "بانتظار المعالجة"),
  transcribing: t("Processing video", "جارٍ معالجة الفيديو"),
  failed: t("Processing failed", "فشلت المعالجة"),
  ready: t("Ready", "جاهز"),
});

function formatDuration(seconds) {
  if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return "Unknown";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const remainder = String(total % 60).padStart(2, "0");
  return [hours || null, minutes, remainder].filter((part) => part !== null).join(":");
}

export default function LessonDetails({ record, onProcessed }) {
  const { t } = useLanguage();
  const [lesson, setLesson] = useState(record);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [failedPreview, setFailedPreview] = useState(null);
  const [retryingPreview, setRetryingPreview] = useState(false);
  const previewId = useId();
  const processingId = useId();
  const lessonUrl = "/api/admin/lessons/" + record.id;
  const status = lesson.processing_status;
  const processing = status === "transcribing";
  const hasVideo = Boolean(lesson.video_public_id || lesson.video_url || lesson.video_playback_url);
  const refreshList = useEffectEvent(() => onProcessed({ keepOpen: true }));

  useEffect(() => {
    if (!processing || busy || retryingPreview) return;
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
  }, [lessonUrl, processing, busy, retryingPreview]);

  async function retryPreview() {
    setRetryingPreview(true);
    setError("");
    try {
      const { data } = await api.get(lessonUrl);
      setLesson(data);
      setFailedPreview(null);
      setStatusUnavailable(false);
      if (processing && data.processing_status !== "transcribing") {
        onProcessed({ keepOpen: true });
      }
    } catch (failure) {
      setError(adminError(failure, t("Unable to refresh the video preview. Try again.", "تعذّر تحديث معاينة الفيديو. حاول مجدداً.")));
    } finally {
      setRetryingPreview(false);
    }
  }

  async function applyAction() {
    setBusy(true);
    setError("");
    try {
      await getCsrfCookie();
      if (confirm === "delete") {
        await api.delete(lessonUrl);
        onProcessed({ message: t("Lesson deleted.", "حُذف الدرس.") });
      } else if (confirm === "archive") {
        const { data } = await api.patch(lessonUrl + "/archive");
        setLesson(data);
        onProcessed({ keepOpen: true, message: t("Lesson archived.", "تمت أرشفة الدرس.") });
      } else if (confirm === "publish") {
        const { data } = await api.patch(lessonUrl + "/publish", { review_version: lesson.review_version });
        setLesson(data);
        onProcessed({ keepOpen: true, message: t("Lesson approved and published.", "تمت الموافقة على الدرس ونشره.") });
      } else if (confirm === "reject") {
        const { data } = await api.patch(lessonUrl + "/reject", { review_version: lesson.review_version, feedback: feedback.trim() });
        setLesson(data);
        setFeedback("");
        onProcessed({ keepOpen: true, message: t("Lesson returned to the instructor for changes.", "أُعيد الدرس إلى المدرّس للتعديل.") });
      } else if (confirm === "stop") {
        const { data } = await api.delete(lessonUrl + "/process");
        setLesson(data);
        setStatusUnavailable(false);
        onProcessed({ keepOpen: true, message: t("Processing stopped.", "أُوقفت المعالجة.") });
      } else {
        await api.post(lessonUrl + "/process");
        setLesson((previous) => ({
          ...previous,
          status: "draft",
          review_submitted_at: null,
          processing_status: "transcribing",
          processing_stage: "queued",
          processing_error: null,
        }));
        onProcessed({ keepOpen: true });
      }
    } catch (failure) {
      setError(adminError(failure, t("Unable to update the lesson. Try again.", "تعذّر تحديث الدرس. حاول مجدداً.")));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  let message = t("Start processing to create the transcript and search index.", "ابدأ المعالجة لإنشاء النص وفهرس البحث.");
  let action = t("Process video", "معالجة الفيديو");
  if (!hasVideo) {
    message = t("Attach a video in the lesson editor to start processing.", "أرفق فيديو في محرّر الدرس لبدء المعالجة.");
  } else if (processing) {
    message = t("The transcript and search index are being prepared. This status updates automatically.", "جارٍ إعداد النص وفهرس البحث. تتحدّث الحالة تلقائياً.");
  } else if (status === "failed") {
    message = t("Processing stopped before completion. Retry to continue from the last saved step.", "توقفت المعالجة قبل اكتمالها. أعد المحاولة للمتابعة من آخر خطوة محفوظة.");
    action = t("Retry processing", "إعادة المحاولة");
  } else if (status === "ready") {
    message = lesson.status === "published"
      ? t("The video and transcript are available to learners.", "الفيديو والنص متاحان للمتعلّمين.")
      : t("Review the video and transcript before approving the lesson.", "راجع الفيديو والنص قبل الموافقة على الدرس.");
    action = t("Reprocess video", "إعادة معالجة الفيديو");
  }

  const assignments = lesson.path_items_count ?? 0;
  const linked = Boolean(assignments || lesson.guided_paths_count || lesson.generated_quizzes_count || lesson.tutor_messages_exists);
  const stopped = lesson.processing_stage === "cancelled";
  const awaitingSubmission = lesson.status === "draft" && lesson.review_required && !lesson.review_submitted_at;
  const canPublish = !awaitingSubmission && hasVideo && Boolean(lesson.transcript?.trim()) && status === "ready"
    && !lesson.pending_content_version && !lesson.review_feedback && lesson.status === "draft";
  const actionsDisabled = busy || retryingPreview;
  const actionConfig = {
    process: { label: action, text: lesson.status === "published"
      ? t("This moves the lesson back to draft while its video is processed.", "سيعود الدرس إلى المسودات أثناء معالجة الفيديو.")
      : t("The transcript and search index will be prepared in the background.", "سيُعدّ النص وفهرس البحث في الخلفية.") },
    stop: { label: t("Stop processing", "إيقاف المعالجة"), text: t("The current processing run will end at its next checkpoint. You can start a new run later.", "ستتوقف المعالجة عند نقطة الحفظ التالية. يمكنك إعادة تشغيلها لاحقاً.") },
    archive: { label: t("Archive lesson", "أرشفة الدرس"), text: t("Learners will lose access to this lesson. Their progress and history will be preserved.", "لن يعود الدرس متاحاً للمتعلّمين، وسيُحفظ تقدّمهم وسجلّهم.") },
    publish: { label: t("Approve and publish", "الموافقة والنشر"), text: t("Learners assigned to this lesson will be able to watch the approved video.", "سيتمكن المتعلّمون المعيّن لهم هذا الدرس من مشاهدة الفيديو المعتمد.") },
    reject: { label: t("Request changes", "طلب تعديلات"), text: t("The instructor will receive your feedback. The lesson stays private until it is resubmitted and approved.", "سيتلقّى المدرّس ملاحظاتك. سيبقى الدرس مخفياً حتى يُعاد إرساله وتتم الموافقة عليه.") },
    delete: { label: t("Delete lesson", "حذف الدرس"), text: t("This permanently removes the lesson record. Its uploaded video is kept in Cloudinary.", "سيُحذف سجلّ الدرس نهائياً ويبقى الفيديو المرفوع في Cloudinary.") },
  };
  const duration = formatDuration(lesson.duration_seconds);
  const playbackUrl = lesson.video_playback_url;
  const previewFailed = playbackUrl && playbackUrl === failedPreview;
  return (
    <div className="lesson-detail">
      <dl className="lesson-detail-facts">
        <div><dt>{t("Skill", "المهارة")}</dt><dd>{lesson.skill?.name ?? t("Unassigned", "غير محدد")}</dd></div>
        <div><dt>{t("Instructor", "المدرّس")}</dt><dd>{lesson.instructor?.name ?? t("Unassigned", "غير محدد")}</dd></div>
        <div><dt>{t("Difficulty", "المستوى")}</dt><dd className="lesson-detail-level">{lesson.difficulty_level ?? t("Unassigned", "غير محدد")}</dd></div>
        <div><dt>{t("Learner assignments", "عدد المتعلّمين المعيّن لهم الدرس")}</dt><dd>{assignments}</dd></div>
      </dl>

      <div className="lesson-detail-grid">
        <section className="lesson-detail-media" aria-labelledby={previewId}>
          <div className="lesson-detail-section-heading">
            <h3 id={previewId}><Icon icon={faClapperboard} /> {t("Video preview", "معاينة الفيديو")}</h3>
            {duration !== "Unknown" && <span className="lesson-detail-duration" aria-label={t("Duration ", "المدة ") + duration}>{duration}</span>}
          </div>
          {playbackUrl && !previewFailed ? (
            <video className="lesson-detail-player" controls playsInline preload="metadata"
              aria-label={lesson.title + t(" video preview", " معاينة الفيديو")} src={playbackUrl}
              poster={lesson.thumbnail_url || undefined} onError={() => setFailedPreview(playbackUrl)} />
          ) : (
            <div className="lesson-detail-no-video">
              <Icon icon={faVideo} />
              <span role={previewFailed ? "status" : undefined}>
                {hasVideo ? t("The video preview is unavailable.", "معاينة الفيديو غير متاحة.") : t("No video attached", "لم يُرفق فيديو")}
              </span>
              {previewFailed && <button type="button" className="btn btn-outline" disabled={actionsDisabled}
                onClick={retryPreview}>{retryingPreview ? t("Refreshing preview…", "جارٍ تحديث المعاينة…") : t("Retry preview", "إعادة المعاينة")}</button>}
            </div>
          )}
          {lesson.description && <p className="lesson-detail-description">{lesson.description}</p>}
          {lesson.summary && <section className="lesson-detail-summary"><h3>{t("Summary", "الملخص")}</h3><p>{lesson.summary}</p></section>}
          {lesson.transcript && (
            <details className="lesson-detail-transcript">
              <summary>{t("Read transcript", "قراءة النص")}</summary>
              <p dir="auto">{lesson.transcript}</p>
            </details>
          )}
        </section>

        <section className="lesson-detail-processing" aria-labelledby={processingId}>
          <div className="lesson-detail-section-heading">
            <h3 id={processingId}>{t("Video processing", "معالجة الفيديو")}</h3>
            <AdminStatus value={lesson.status} />
          </div>
          <div className="lesson-detail-progress" role="status">
            <p className="lesson-detail-state">
              {processing && <span className="admin-loading-indicator" aria-hidden="true" />}
              <AdminStatus value={processing ? "processing" : status}
                label={stopped ? t("Processing stopped", "توقفت المعالجة") : hasVideo ? processingLabels(t)[status] : t("No video", "لا يوجد فيديو")} />
            </p>
            <p>{stopped ? t("Start a new run when you’re ready to continue.", "ابدأ معالجة جديدة حين تكون مستعداً للمتابعة.") : message}</p>
          </div>
          {(lesson.content_version > 0 || lesson.pending_content_version > 0) && (
            <dl className="lesson-detail-versions">
              {lesson.content_version > 0 && <div><dt>{t("Active version", "الإصدار النشط")}</dt><dd>{lesson.content_version}</dd></div>}
              {lesson.pending_content_version > 0 && <div><dt>{status === "failed" ? t("Pending version", "الإصدار المعلّق") : t("Preparing version", "الإصدار قيد الإعداد")}</dt><dd>{lesson.pending_content_version}</dd></div>}
            </dl>
          )}
          {statusUnavailable && <p role="status">{t("Status is temporarily unavailable. Checking again shortly.", "الحالة غير متاحة مؤقتاً. سنعيد التحقق بعد قليل.")}</p>}
          {!stopped && <LessonProcessingState lesson={lesson} showVersion={false} />}
          <Notice error>{error}</Notice>
          {awaitingSubmission && <p>{t("Waiting for the instructor to submit this draft.", "بانتظار إرسال المدرّس لهذه المسودة.")}</p>}
          {lesson.review_feedback && <div><strong>{t("Changes requested", "مطلوب تعديل")}</strong><p dir="auto">{lesson.review_feedback}</p></div>}
          {canPublish && <button type="button" className="btn btn-primary" disabled={actionsDisabled || previewFailed || !playbackUrl} onClick={() => setConfirm("publish")}>
            {actionConfig.publish.label}
          </button>}
          {lesson.review_submitted_at && <div className="sp-form">
            <label>{t("Feedback for the instructor", "ملاحظات للمدرّس")}
              <textarea rows={3} dir="auto" value={feedback} maxLength={6000} disabled={actionsDisabled} onChange={(event) => setFeedback(event.target.value)} />
            </label>
            <button type="button" className="btn btn-outline" disabled={actionsDisabled || !feedback.trim()} onClick={() => setConfirm("reject")}>
              {t("Request changes", "طلب تعديلات")}
            </button>
          </div>}
          {processing ? (
            <button type="button" className="btn btn-outline" disabled={actionsDisabled} onClick={() => setConfirm("stop")}>
              <Icon icon={faStop} /> {t("Stop processing", "إيقاف المعالجة")}
            </button>
          ) : hasVideo && (
            <button type="button" className={status === "ready" ? "btn btn-outline" : "btn btn-primary"}
              disabled={actionsDisabled} onClick={() => setConfirm("process")}>
              {status === "failed" || status === "ready" ? <Icon icon={faRotateRight} /> : <Icon icon={faVideo} />} {action}
            </button>
          )}
          {!processing && <div className="sp-actions">
            {lesson.status !== "archived" && <button type="button" className="btn btn-outline" disabled={actionsDisabled} onClick={() => setConfirm("archive")}>
              <Icon icon={faBoxArchive} /> {t("Archive lesson", "أرشفة الدرس")}
            </button>}
            {!linked && <button type="button" className="btn btn-destructive" disabled={actionsDisabled} onClick={() => setConfirm("delete")}>
              <Icon icon={faTrash} /> {t("Delete lesson", "حذف الدرس")}
            </button>}
          </div>}
          {!processing && linked && <p>{t("This lesson has linked records. Archive it to preserve them.", "هناك سجلات مرتبطة بالدرس. أرشفه للحفاظ عليها.")}</p>}
        </section>
      </div>
      {confirm && (
        <Confirm destructive={confirm === "delete"} title={actionConfig[confirm].label + t("?", "؟")} label={actionConfig[confirm].label} busy={busy} onConfirm={applyAction} onCancel={() => setConfirm(null)}>
          {actionConfig[confirm].text}
        </Confirm>
      )}
    </div>
  );
}
