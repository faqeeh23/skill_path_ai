import { useLanguage } from "../../../hooks/useLanguage";
import { Notice } from "../../../components/ui/SharedUi";
const labels = { retrying: "Retrying after a processing error", waiting_for_capacity: "Waiting for a video processing slot", queued: "Video queued for processing", download: "Downloading the video", transcription: "Transcribing speech", refinement: "Correcting the transcript", summary: "Preparing lesson summary", validation: "Checking transcript integrity", chunks: "Preparing lesson excerpts", index: "Building the lesson search index", ready: "Ready for your review", failed: "Processing needs attention" };
export default function LessonProcessingState({ lesson, showVersion = true }) {
  const { t } = useLanguage();
  const stage = lesson.processing_stage;
  const stages = {
    retrying: "إعادة المحاولة بعد خطأ في المعالجة", waiting_for_capacity: "بانتظار دور الفيديو للمعالجة",
    queued: "الفيديو في قائمة الانتظار", download: "تنزيل الفيديو", transcription: "تحويل الصوت إلى نص",
    refinement: "تصحيح النص", summary: "إعداد ملخص الدرس", validation: "التحقق من سلامة النص",
    chunks: "تجهيز مقتطفات الدرس", index: "بناء فهرس البحث", ready: "جاهز للمراجعة", failed: "تتطلب المعالجة تدخلاً",
  };
  return <div className="lesson-processing-details" role="group" aria-label={t("Lesson processing details", "تفاصيل معالجة الدرس")}>
    {lesson.processing_stage && <p role="status"><span className="learning-status" data-status={lesson.processing_stage}>{t(labels[stage] ?? stage, stages[stage])}</span></p>}
    {lesson.processing_stage === "transcription" && lesson.transcription_progress != null && <p role="status">{t("Speech transcription", "تحويل الصوت إلى نص")} {lesson.transcription_progress}%</p>}
    {lesson.processing_error && <Notice error>{lesson.processing_error}</Notice>}
    {showVersion && <p>{t("Active content version", "إصدار المحتوى الحالي")} {lesson.content_version || t("none", "لا يوجد")}{lesson.pending_content_version ? t(` · Preparing version ${lesson.pending_content_version}`, ` · جارٍ إعداد الإصدار ${lesson.pending_content_version}`) : ""}</p>}
  </div>;
}
