import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight, CheckCircle2, LockKeyhole, PlayCircle, ListVideo, Sparkles } from "lucide-react";
import { lessonHref } from "../lessonNavigation";
import { videoTime } from "../learningStep";

export function LessonPager({ playlist, leaving, busy = false }) {
  const { t } = useLanguage();
  return <nav className="lesson-pager" aria-label={t("Lesson navigation", "التنقل بين الدروس")}>
    {playlist.previous && !busy ? <Link className="btn btn-outline lesson-prev" to={lessonHref(playlist.previous)} onClick={leaving} title={playlist.previous.title}><ChevronLeft size={18} aria-hidden="true" />{t("Previous", "السابق")}</Link>
      : <button className="btn btn-outline lesson-prev" type="button" disabled><ChevronLeft size={18} aria-hidden="true" />{t("Previous", "السابق")}</button>}
    {playlist.next && !busy ? <Link className="btn btn-primary lesson-next" to={lessonHref(playlist.next)} onClick={leaving} title={playlist.next.title}>{playlist.next.access?.allowed === false && <LockKeyhole size={15} aria-hidden="true" />}{t("Next video", "الفيديو التالي")}<ChevronRight size={18} aria-hidden="true" /></Link>
      : <button className="btn btn-primary lesson-next" type="button" disabled>{busy ? t("Saving progress", "جارٍ حفظ التقدّم") : t("Next video", "الفيديو التالي")}<ChevronRight size={18} aria-hidden="true" /></button>}
  </nav>;
}

export function LessonCourseOutline({ playlist, lessonId, resource, leaving }) {
  const { t } = useLanguage();
  const list = useRef(null);
  useEffect(() => {
    const current = list.current?.querySelector('[aria-current="page"]');
    if (!current || !list.current) return;
    // Scroll only the lesson list, not the video or the page.
    const viewport = list.current;
    const row = current.getBoundingClientRect(), box = viewport.getBoundingClientRect();
    if (row.top < box.top || row.bottom > box.bottom) viewport.scrollTop += row.top - box.top - 12;
  }, [lessonId, resource.loading]);
  return <section className="lesson-course-content" aria-labelledby="lesson-course-title">
    <header className="lesson-course-heading">
      <div><h2 id="lesson-course-title">{t("Your learning plan", "خطتك التعليمية")}</h2>{playlist.title && <p>{playlist.title}</p>}</div>
      {playlist.items.length > 0 && <div className="lesson-course-progress">
        <span>{playlist.completed} / {playlist.items.length} videos completed</span>
        <progress max={playlist.items.length} value={playlist.completed} aria-label={t("Assigned videos completed", "الفيديوهات المكتملة")} />
      </div>}
    </header>
    {resource.loading && <p className="lesson-course-feedback" role="status">{t("Loading your assigned videos...", "جارٍ تحميل الفيديوهات…")}</p>}
    {resource.error && <div className="lesson-course-feedback"><p role="alert">Couldn't load your learning plan.</p><button className="btn btn-outline" type="button" onClick={resource.refresh}>{t("Retry", "حاول مجددًا")}</button></div>}
    {!resource.loading && !resource.error && !playlist.items.length && <p className="lesson-course-feedback">No assigned videos to show. <Link to="/dashboard/path">{t("View your roadmap", "اعرض خريطة تعلّمك")}</Link></p>}
    {playlist.items.length > 0 && <ol ref={list} className="lesson-course-list">
      {playlist.items.map((item, index) => {
        const current = String(item.id) === String(lessonId);
        const unavailable = item.access?.allowed === false;
        const status = item.completed ? "Completed" : unavailable ? item.access.can_unlock ? "Trial unlock" : "Locked" : item.optionalReview ? "Optional review" : current ? "Now watching" : "Assigned";
        const ItemIcon = item.completed ? CheckCircle2 : unavailable ? LockKeyhole : PlayCircle;
        return <li key={item.id}>
          <Link className="lesson-course-row" to={lessonHref(item)} aria-current={current ? "page" : undefined} data-completed={item.completed} onClick={current ? undefined : leaving}>
            <span className="lesson-course-number">{String(index + 1).padStart(2, "0")}</span>
            <ItemIcon className="lesson-course-icon" size={19} aria-hidden="true"/>
            <span className="lesson-course-copy"><strong dir="auto">{item.title}</strong><small>{[item.skill, item.duration > 0 ? videoTime(item.duration) : "", status].filter(Boolean).join(" · ")}</small></span>
          </Link>
        </li>;
      })}
    </ol>}
  </section>;
}

export function LessonPanelSwitch({ panel, onChange, locked }) {
  const { t } = useLanguage();
  return <div className="lesson-side-tabs" role="group" aria-label={t("Learning panel", "لوحة التعلّم")}>
    <button type="button" aria-pressed={panel === "curriculum"} aria-controls="lesson-course-panel" onClick={() => onChange("curriculum")}><ListVideo size={17} aria-hidden="true"/>{t("Course content", "محتوى المساق")}</button>
    {!locked && <button type="button" aria-pressed={panel === "tutor"} aria-controls="lesson-tutor-panel" onClick={() => onChange("tutor")}><Sparkles size={17} aria-hidden="true"/>{t("AI Tutor", "المدرّس الذكي")}</button>}
  </div>;
}
