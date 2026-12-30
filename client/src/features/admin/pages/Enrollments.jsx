import { useLanguage } from "../../../hooks/useLanguage";
import { useState } from "react";
import { faListCheck } from "@fortawesome/free-solid-svg-icons";
import { Link, useSearchParams } from "react-router";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";

export default function Enrollments() {
  const { t } = useLanguage();
  const [status, setStatus] = useState("");
  const [params, setParams] = useSearchParams();
  const userId = params.get("user_id");
  const pathId = params.get("path_id");

  return <RecordManager resource="enrollments" title={t("Enrollments", "الالتحاقات")} noun={t("enrollment", "التحاق")} icon={faListCheck}
    description={t("Monitor assigned lessons, assessment attempts, and project activity.", "تابع الدروس المسندة ومحاولات التقييم ونشاط المشاريع.")}
    filters={{ status: status || undefined, user_id: userId || undefined, path_id: pathId || undefined }}
    filterControls={(resetPage) => <>
      <label>{t("Status", "الحالة")} <select value={status} onChange={(event) => {
        setStatus(event.target.value);
        resetPage();
      }}><option value="">{t("All statuses", "كل الحالات")}</option><option value="active">{t("Active", "نشط")}</option><option value="paused">{t("Paused", "متوقف مؤقتاً")}</option></select></label>
      {(userId || pathId) && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>{t("Clear linked filter", "إلغاء التصفية المرتبطة")}</button>}
    </>}
    columns={[t("Student", "الطالب"), t("Learning path", "مسار التعلّم"), t("Enrolled", "تاريخ الالتحاق"), t("Completed lessons", "الدروس المكتملة"), t("Submitted assessments", "التقييمات المسلّمة"), t("Status", "الحالة")]}
    cells={(row) => <><th scope="row">{row.user?.name}</th><td>{row.path?.title}</td>
      <td>{new Date(row.enrolled_at).toLocaleDateString()}</td><td>{row.completed_lessons_count} / {row.path_items_count}</td>
      <td>{row.completed_assessments_count}</td><td><AdminStatus value={row.status} /></td></>}
    details={(row) => <>
      <p>{row.user?.name} · {row.path?.title} <AdminStatus value={row.status} /></p>
      <h3>{t("Assigned lessons", "الدروس المسندة")}</h3>
      {row.path_items.length ? <ol>{row.path_items.map((item) => <li key={item.id}>{item.lesson.title} ·
        {item.completed_at ? t(" Completed", " مكتمل") : t(" Incomplete", " غير مكتمل")}</li>)}</ol> : <p>{t("No lessons assigned.", "لم تُسند أي دروس.")}</p>}
      <h3>{t("Assessment attempts", "محاولات التقييم")}</h3>
      {row.quiz_submissions.length ? <ul>{row.quiz_submissions.map((submission) =>
        <li key={submission.id}>{submission.quiz.title} · {submission.submitted_at ? t("Submitted", "تم التسليم") : t("In progress", "قيد التنفيذ")}</li>)}</ul> : <p>{t("No assessment attempts.", "لا توجد محاولات تقييم.")}</p>}
      <h3>{t("Project", "المشروع")}</h3>
      {row.project ? <p>{row.project.title} · <Link to={`/admin/projects?project_id=${row.project.id}`}>{t("View project", "عرض المشروع")}</Link></p> : <p>{t("No project assigned.", "لم يُسند أي مشروع.")}</p>}
    </>}
  />;
}
