import { useLanguage } from "../../hooks/useLanguage";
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

// Only send fields the instructor can edit. The server resolves media metadata from the verified upload.
const lessonFields = Object.keys(draft).concat("review_version");
const lessonFilters = (t) => [
  ["", t("All lessons", "كل الدروس")], ["ready", t("Ready for admin review", "جاهز لمراجعة الإدارة")], ["draft", t("Drafts", "المسودات")],
  ["pending", t("Submitted for review", "أُرسل للمراجعة")], ["rejected", t("Changes requested", "مطلوب تعديل")],
  ["published", t("Published", "منشور")], ["archived", t("Archived", "مؤرشف")],
];
const videoFilters = (t) => [
  ["", t("All videos", "كل الفيديوهات")], ["processing", t("Processing", "قيد المعالجة")], ["failed", t("Failed", "تعذّرت المعالجة")],
  ["uploaded", t("Waiting to process", "بانتظار المعالجة")], ["ready", t("Ready for admin review", "جاهز لمراجعة الإدارة")],
];

function failureMessage(failure, fallback) {
  return Object.values(failure.response?.data?.errors ?? {})[0]?.[0]
    ?? failure.response?.data?.message ?? fallback;
}

function LessonEditor({ lesson, onClose, onSaved }) {
  const { t } = useLanguage();
  const skills = useResource("/api/instructor/skills");
  const [editing, setEditing] = useState(() => ({ ...lesson, status: lesson.status === "archived" ? "archived" : "draft" }));
  const [uploadPending, setUploadPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef(null);
  const replacingVideo = editing.video_public_id !== lesson.video_public_id;
  const processing = Boolean(lesson.pending_content_version) && !replacingVideo;
  const processingFailed = processing && lesson.processing_status === "failed";
  const published = lesson.status === "published";
  const submitted = Boolean(lesson.review_submitted_at);
  const canSubmit = lesson.id && lesson.status === "draft" && editing.status === "draft"
    && !submitted && !replacingVideo && !processing && lesson.processing_status === "ready"
    && (lesson.video_public_id || lesson.video_url) && Boolean(editing.transcript?.trim());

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
    const submit = event.nativeEvent.submitter?.name === "submit_review";
    let savedDraft = false;
    const payload = Object.fromEntries(lessonFields.filter((field) => editing[field] !== undefined).map((field) => [field, editing[field]]));
    try {
      await getCsrfCookie();
      const url = `/api/instructor/lessons/${lesson.id}`;
      let record = lesson;
      if (!submit || lessonFields.some((field) => editing[field] !== lesson[field])) {
        const { data } = await (lesson.id ? api.put(url, payload) : api.post("/api/instructor/lessons", payload));
        record = data;
        savedDraft = true;
      }
      if (submit) {
        const { data } = await api.post(url + "/submit", { review_version: record.review_version });
        record = data;
      }
      onSaved(record);
    } catch (failure) {
      setError(savedDraft
        ? t("Draft saved. Submission could not be confirmed. Reopen the lesson to check its status.", "حُفظت المسودة وتعذّر تأكيد الإرسال. أعد فتح الدرس للتحقق من حالته.")
        : failureMessage(failure, submit ? t("Unable to submit for review. Try again.", "تعذّر الإرسال للمراجعة. حاول مجدداً.") : t("Unable to save the lesson. Try again.", "تعذّر حفظ الدرس. حاول مجدداً.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="instructor-editor-heading" ref={heading}>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>{t("Back to lessons", "العودة إلى الدروس")}</button>
        <h1 tabIndex={-1}>{lesson.id ? lesson.title : t("New lesson", "درس جديد")}</h1>
        {lesson.id && <StatusPill value={lesson.status} />}
      </div>
      <form className="sp-form instructor-editor" onSubmit={save}>
        <div className="instructor-editor-grid">
          <div className="instructor-editor-main">
            <section className="sp-panel sp-form">
              <h2>{t("Lesson details", "تفاصيل الدرس")}</h2>
              <label>{t("Title", "العنوان")}<input required disabled={processing} maxLength={255} value={editing.title} onChange={(e) => change("title", e.target.value)} /></label>
              <div className="sp-form-grid">
                <label>{t("Skill", "المهارة")}<select required disabled={processing || skills.loading} value={editing.skill_id} onChange={(e) => change("skill_id", e.target.value)}>
                  <option value="">{skills.loading ? t("Loading skills…", "جارٍ تحميل المهارات…") : t("Choose a skill", "اختر مهارة")}</option>
                  {skills.data?.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
                </select></label>
                <label>{t("Difficulty", "المستوى")}<select value={editing.difficulty_level ?? "beginner"} onChange={(e) => change("difficulty_level", e.target.value)}>
                  <option value="beginner">{t("Beginner", "مبتدئ")}</option><option value="intermediate">{t("Intermediate", "متوسط")}</option><option value="advanced">{t("Advanced", "متقدّم")}</option>
                </select></label>
              </div>
              {skills.error && <Notice error>{skills.error}</Notice>}
              {skills.error && <button type="button" className="btn btn-outline" onClick={skills.refresh}>{t("Reload skills", "إعادة تحميل المهارات")}</button>}
              <label>{t("Description", "الوصف")}<textarea dir="auto" rows={3} maxLength={15000} value={editing.description ?? ""} onChange={(e) => change("description", e.target.value)} /></label>
            </section>
            <section className="sp-panel sp-form">
              <h2>{t("Video", "الفيديو")}</h2>
              {lesson.video_playback_url && !replacingVideo && <video playsInline className="learning-video instructor-video" controls preload="none" src={lesson.video_playback_url} aria-label={t("Current lesson video", "فيديو الدرس الحالي")} />}
              <VideoUploader
                disabled={busy}
                uploadOnSelect
                onPendingChange={setUploadPending}
                onUploadSuccess={(video) => setEditing((current) => ({
                  ...current,
                  video_public_id: video.video_public_id,
                  status: "draft",
                }))}
              />
            </section>
            {lesson.id && !replacingVideo && (
              <section className="sp-panel sp-form" aria-label={t("Lesson transcript", "نص الدرس")}>
                <h2>{t("Transcript and summary", "النص والملخص")}</h2>
                {processing ? <LessonProcessingState lesson={lesson} showVersion={false} /> : <>
                  <label>{t("Corrected transcript", "النص المنقح")}<textarea dir="auto" rows={9} maxLength={200000} value={editing.transcript ?? ""} onChange={(e) => change("transcript", e.target.value)} /></label>
                  <label>{t("Summary", "الملخص")}<textarea dir="auto" rows={3} maxLength={10000} value={editing.summary ?? ""} onChange={(e) => change("summary", e.target.value)} /></label>
                </>}
              </section>
            )}
            {!lesson.id && <details className="sp-panel">
              <summary>{t("Add an existing transcript or summary", "إضافة نص أو ملخص موجود")}</summary>
              <div className="sp-form instructor-transcript-fields">
                <label>{t("Transcript", "النص")}<textarea dir="auto" rows={5} maxLength={200000} value={editing.transcript} onChange={(e) => change("transcript", e.target.value)} /></label>
                <label>{t("Summary", "الملخص")}<textarea dir="auto" rows={3} maxLength={10000} value={editing.summary} onChange={(e) => change("summary", e.target.value)} /></label>
              </div>
            </details>}
          </div>
          <aside className="sp-panel instructor-editor-aside">
            <div className="instructor-publish-heading">
              <h2>{t("Publishing", "النشر")}</h2>
              <StatusPill value={replacingVideo ? "draft" : lesson.status} />
            </div>
            {processingFailed ? <p>{t("Video processing failed.", "تعذّرت معالجة الفيديو.")} <Link to="/instructor/resources?filter=failed">{t("Review and retry", "المراجعة وإعادة المحاولة")}</Link>.</p>
              : processing ? <p>{t("Processing is running in the background.", "تجري المعالجة في الخلفية.")} <Link to="/instructor/resources?filter=processing">{t("Track progress", "تتبّع التقدّم")}</Link>.</p>
              : replacingVideo || !lesson.id ? <p>{t("Attach a video and save the draft to start processing. You can continue working while it runs.", "أرفق فيديو واحفظ المسودة لبدء المعالجة. يمكنك متابعة العمل في هذه الأثناء.")}</p>
                : submitted ? <p>{t("Submitted for review. Changes to this draft will withdraw the submission.", "أُرسلت المسودة للمراجعة. سيؤدي تعديلها إلى سحب طلب المراجعة.")}</p>
                : <p>{t("Review the transcript and submit your draft. An admin checks the video and transcript before publishing.", "راجع النص وأرسل المسودة. ستراجع الإدارة الفيديو والنص قبل النشر.")}</p>}
            {lesson.review_feedback && <div><h3>{t("Changes requested", "مطلوب تعديل")}</h3><p dir="auto">{lesson.review_feedback}</p></div>}
            {published && <Notice>{t("Saving removes this lesson from student view until an admin approves it again. Learner progress is preserved.", "سيؤدي الحفظ إلى إخفاء الدرس عن الطلاب حتى توافق عليه الإدارة مجدداً. سيُحفظ تقدّم المتعلّمين.")}</Notice>}
            {lesson.id && <label>{t("Save as", "حفظ بصيغة")}<select value={editing.status} onChange={(e) => change("status", e.target.value)}>
              <option value="draft">{t("Draft", "مسودة")}</option>
              <option value="archived" disabled={replacingVideo}>{t("Archived", "مؤرشف")}</option>
            </select></label>}
            <div className="sp-actions">
              <button className={canSubmit ? "btn btn-outline" : "btn btn-primary"} disabled={busy || uploadPending || skills.loading}>
                {busy ? t("Saving…", "جارٍ الحفظ…") : editing.status === "archived" ? t("Save as archived", "نقل إلى الأرشيف") : t("Save draft", "حفظ المسودة")}
              </button>
              {canSubmit && <button name="submit_review" className="btn btn-primary" disabled={busy || uploadPending || skills.loading}>
                {lesson.review_feedback ? t("Resubmit for review", "إعادة الإرسال للمراجعة") : t("Submit for review", "إرسال للمراجعة")}
              </button>}
            </div>
            {error && <Notice error>{error}</Notice>}
          </aside>
        </div>
      </form>
    </div>
  );
}

function LoadLessonEditor({ id, onClose, onSaved }) {
  const { t } = useLanguage();
  const detail = useResource(`/api/instructor/lessons/${id}`);
  return <>
    {(detail.loading || detail.error) && <button type="button" className="btn btn-outline" onClick={onClose}>{t("Back to lessons", "العودة إلى الدروس")}</button>}
    <ResourceState resource={detail}>
      {detail.data && <LessonEditor lesson={detail.data} onClose={onClose} onSaved={onSaved} />}
    </ResourceState>
  </>;
}

export default function InstructorLessons({ resourcesOnly = false }) {
  const { t } = useLanguage();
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
      message: lesson.status === "archived" ? t("Lesson archived.", "تمت أرشفة الدرس.")
        : lesson.processing_status === "transcribing" ? t("Draft saved. Video processing has started.", "حُفظت المسودة وبدأت معالجة الفيديو.")
          : lesson.review_submitted_at ? t("Lesson submitted for admin review.", "أُرسل الدرس لمراجعة الإدارة.") : t("Draft saved.", "حُفظت المسودة."),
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
      setNotice({ error: true, message: failureMessage(failure, t("Unable to start video processing.", "تعذّر بدء معالجة الفيديو.")) });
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
      <Header title={resourcesOnly ? t("Video processing", "معالجة الفيديو") : t("Lessons", "الدروس")} action={
        <Link className={resourcesOnly ? "btn btn-outline" : "btn btn-primary"} to="/instructor/lessons?new=1">{t("New lesson", "درس جديد")}</Link>
      }>
        {resourcesOnly ? t("Track transcripts and retry videos that need attention.", "تابع إعداد النصوص وأعد محاولة معالجة الفيديوهات المتعثّرة.") : t("Create lessons and save drafts for admin review.", "أنشئ دروساً واحفظ المسودات لمراجعة الإدارة.")}
      </Header>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {notice?.lesson?.processing_status === "transcribing" && <Link className="instructor-followup" to="/instructor/resources?filter=processing">{t("Track video processing", "تتبّع معالجة الفيديو")}</Link>}
      <InstructorFilters list={list} searchLabel={t("Search lesson titles", "البحث في عناوين الدروس")} options={resourcesOnly ? videoFilters(t) : lessonFilters(t)} refresh={resourcesOnly ? resource.refresh : undefined} />
      <ResourceState resource={resource}>
        <section className="instructor-list" aria-label={resourcesOnly ? t("Videos", "الفيديوهات") : t("Lessons", "الدروس")}>
          <div className="instructor-list-heading"><h2>{resourcesOnly ? t("Lesson videos", "فيديوهات الدروس") : t("Your lessons", "دروسك")}</h2><span>{resource.data?.total ?? 0} {t("results", "نتيجة")}</span></div>
          {rows.map((row) => {
            const processingActive = row.processing_status === "transcribing";
            const failed = row.processing_status === "failed";
            const ready = row.status === "draft" && row.processing_status === "ready" && !row.review_submitted_at;
            const reviewLabel = row.review_submitted_at ? t("Submitted for review", "أُرسل للمراجعة")
              : row.changes_requested && row.status === "draft" ? t("Changes requested", "مطلوب تعديل")
              : ready ? t("Ready for admin review", "جاهز لمراجعة الإدارة") : undefined;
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
                  <StatusPill value={ready ? "ready" : row.status} label={reviewLabel} />
                  {(resourcesOnly || processingActive || failed) && !ready && <StatusPill value={row.processing_status} label={processingActive ? t("Processing", "قيد المعالجة") : undefined} />}
                </div>
                <div className="instructor-row-actions">
                  {showProcess && <button type="button" className="btn btn-outline" onClick={() => { setNotice(null); setProcessing(row); }}>
                    {failed ? t("Retry processing", "إعادة المحاولة") : row.processing_status === "ready" ? t("Reprocess", "إعادة المعالجة") : t("Process video", "معالجة الفيديو")}
                  </button>}
                  <Link className={ready ? "btn btn-primary" : "btn btn-outline"} to={editLink(row)}>{ready ? t("Review transcript", "مراجعة النص") : t("Edit lesson", "تعديل الدرس")}</Link>
                </div>
              </article>
            );
          })}
          {rows.length === 0 && <div className="instructor-empty">
            <h3>{filtered ? t("No matching results", "لا توجد نتائج مطابقة") : resourcesOnly ? t("No lesson videos yet", "لا توجد فيديوهات للدروس بعد") : t("No lessons yet", "لا توجد دروس بعد")}</h3>
            <p>{filtered ? t("Try another search or filter.", "جرّب عبارة بحث أو مرشحاً آخر.") : resourcesOnly ? t("Attach a video to a lesson to track its progress here.", "أرفق فيديو بدرس لمتابعة معالجته هنا.") : t("Create your first lesson to start building your content.", "أنشئ درسك الأول للبدء بإعداد المحتوى.")}</p>
            {!filtered && <Link className="btn btn-primary" to="/instructor/lessons?new=1">{t("New lesson", "درس جديد")}</Link>}
          </div>}
        </section>
        <InstructorPagination data={resource.data} page={list.page} setPage={list.setPage} />
      </ResourceState>
      {processing && <Confirm title={t(`Process ${processing.title}?`, `معالجة ${processing.title}؟`)} label={t("Start processing", "بدء المعالجة")} busy={busy} onConfirm={process} onCancel={() => setProcessing(null)}>
        <p>{t("Video processing runs in the background. The lesson will be a draft until an admin reviews and publishes it.", "تجري معالجة الفيديو في الخلفية. سيبقى الدرس مسودة حتى تراجعه الإدارة وتنشره.")}</p>
        {notice?.error && <Notice error>{notice.message}</Notice>}
      </Confirm>}
    </>
  );
}
