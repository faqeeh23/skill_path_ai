import { useLanguage } from "../../../hooks/useLanguage";
import { useMemo } from "react";
import { faBookOpen } from "@fortawesome/free-solid-svg-icons";
import { useSearchParams } from "react-router";
import VideoUploader from "../../../components/VideoUploader/VideoUploader";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";
import LessonDetails from "../components/LessonDetails";

const getStatuses = (t) => [["draft", t("Draft", "مسودة")], ["published", t("Published", "منشور")], ["archived", t("Archived", "مؤرشف")]];
const getFilters = (t) => [...getStatuses(t), ["pending", t("Submitted for review", "أُرسل للمراجعة")], ["rejected", t("Changes requested", "مطلوب تعديل")]];
const hasVerifiedVideo = ({ record, values }) => Boolean(record.video_public_id || values.video_public_id);
const missingSubmission = (record, values) => record.status === "draft" && record.review_required
  && !record.review_submitted_at && values.status === "published";
const getFields = (t) => [
  { name: "title", label: t("Title", "العنوان"), required: true, maxLength: 255 },
  { name: "skill_id", label: t("Skill", "المهارة"), resource: "skills", required: true },
  { name: "instructor_id", label: t("Instructor", "المدرّس"), resource: "users", filters: { role: "instructor" }, required: true },
  { name: "description", label: t("Description", "الوصف"), type: "textarea", maxLength: 15000 },
  { name: "difficulty_level", label: t("Difficulty", "المستوى"), choices: [["beginner", t("Beginner", "مبتدئ")], ["intermediate", t("Intermediate", "متوسط")], ["advanced", t("Advanced", "متقدّم")]] },
  { name: "duration_seconds", label: t("Duration in seconds", "المدة بالثواني"), type: "number", min: 1, readOnly: hasVerifiedVideo },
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
  { name: "video_url", label: t("Cloudinary video URL", "رابط فيديو Cloudinary"), type: "url", maxLength: 255, editOnly: true, readOnly: hasVerifiedVideo },
  { name: "thumbnail_url", label: t("Cloudinary thumbnail URL", "رابط الصورة المصغّرة في Cloudinary"), type: "url", maxLength: 255, editOnly: true },
  { name: "transcript", label: t("Transcript", "النص"), type: "textarea", maxLength: 200000 },
  { name: "summary", label: t("Summary", "الملخص"), type: "textarea", maxLength: 10000 },
  { name: "status", label: t("Publishing status", "حالة النشر"), choices: getStatuses(t), initial: "draft", required: true },
];

export default function PlatformContent() {
  const { t } = useLanguage();
  const filters = getFilters(t);
  const fields = useMemo(() => getFields(t), [t]);
  const [params, setParams] = useSearchParams();
  const status = filters.find(([value]) => value === params.get("status"))?.[0] ?? "";
  const instructorId = params.get("instructor_id");
  const skillId = params.get("skill_id");
  return <RecordManager resource="lessons" title={t("Lessons", "الدروس")} noun={t("lesson", "درس")} icon={faBookOpen}
    createDefaults={skillId ? { skill_id: skillId } : undefined}
    description={t("Manage skill lessons, upload videos, and publish lesson content.", "أدر دروس المهارات وارفع الفيديوهات وانشر محتوى الدروس.")}
    fields={fields} columns={[t("Lesson", "الدرس"), t("Skill", "المهارة"), t("Instructor", "المدرّس"), t("Processing", "المعالجة"), t("Status", "الحالة")]}
    canSubmit={(values, record) => !values.video_upload_pending && !missingSubmission(record, values)}
    extra={({ record, values }) => missingSubmission(record, values)
      ? <p role="alert">{t("The instructor must submit this draft before publication.", "يجب أن يرسل المدرّس المسودة للمراجعة قبل نشرها.")}</p>
      : null}
    toPayload={(data, values) => ({
      ...data,
      review_version: values.review_version,
      ...(values.video_public_id ? { video_public_id: values.video_public_id } : {}),
    })}
    filters={{ status: status || undefined, instructor_id: instructorId || undefined, skill_id: skillId || undefined }}
    filterControls={(resetPage) => <><label>{t("Status", "الحالة")} <select value={status} onChange={(event) => {
      const next = new URLSearchParams(params);
      if (event.target.value) next.set("status", event.target.value);
      else next.delete("status");
      setParams(next, { replace: true });
      resetPage();
    }}><option value="">{t("All statuses", "كل الحالات")}</option>{filters.map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
      {skillId && <button className="btn btn-outline" onClick={() => { const next = new URLSearchParams(params); next.delete("skill_id"); setParams(next); resetPage(); }}>{t("Show all skills", "عرض كل المهارات")}</button>}
      {instructorId && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>{t("Show all instructors", "عرض كل المدرّسين")}</button>}</>}
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.skill?.name}</td><td>{row.instructor?.name}</td>
      <td><AdminStatus value={row.processing_status} label={row.processing_stage === "cancelled" ? t("Stopped", "متوقفة") : undefined} /></td>
      <td><AdminStatus value={row.status} label={row.review_submitted_at ? t("Submitted for review", "أُرسل للمراجعة")
        : row.changes_requested && row.status === "draft" ? t("Changes requested", "مطلوب تعديل") : undefined} /></td></>}
    detailsLabel={t("Manage", "إدارة")}
    details={(row, onProcessed) => <LessonDetails key={row.id} record={row} onProcessed={onProcessed} />}
  />;
}
