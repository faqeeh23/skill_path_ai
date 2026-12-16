import { Notice } from "../../../components/ui/SharedUi";
const labels = { retrying: "Retrying after a processing error", waiting_for_capacity: "Waiting for a video processing slot", queued: "Video queued for processing", download: "Downloading the video", transcription: "Transcribing speech", refinement: "Correcting the transcript", validation: "Checking transcript integrity", chunks: "Preparing lesson excerpts", index: "Building the lesson search index", ready: "Ready for your review", failed: "Processing needs attention" };
export default function LessonProcessingState({ lesson, showVersion = true }) {
  return <div aria-label="Lesson processing details">
    {lesson.processing_stage && <p role="status"><span className="learning-status" data-status={lesson.processing_stage}>{labels[lesson.processing_stage] ?? lesson.processing_stage}</span></p>}
    {lesson.processing_stage === "transcription" && lesson.transcription_progress != null && <p role="status">Speech transcription: {lesson.transcription_progress}%</p>}
    {lesson.processing_error && <Notice error>{lesson.processing_error}</Notice>}
    {showVersion && <p>Active content version: {lesson.content_version || "none"}{lesson.pending_content_version ? ` · Preparing version ${lesson.pending_content_version}` : ""}</p>}
  </div>;
}
