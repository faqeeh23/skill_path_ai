import { useLanguage } from "../../../hooks/useLanguage";
import ProposalReview from "../../projects/ProposalReview";
import { useState } from "react";
import { faFolderOpen } from "@fortawesome/free-solid-svg-icons";
import { useSearchParams } from "react-router";
import RecordManager from "../components/RecordManager";
import { AdminStatus } from "../components/AdminData";

const statuses = (t) => [["proposed", t("Proposed", "مقترح")], ["needs_changes", t("Needs changes", "مطلوب تعديل")], ["approved", t("Approved", "معتمد")]];

export default function Projects() {
  const { t } = useLanguage();
  const [status, setStatus] = useState("");
  const [params, setParams] = useSearchParams();
  const projectId = params.get("project_id");
  return <RecordManager resource="projects" title={t("Projects", "المشاريع")} noun={t("project", "مشروع")} icon={faFolderOpen}
    description={t("Review enrollment projects and the results of submitted work.", "راجع مشاريع المتعلّمين ونتائج الأعمال المسلّمة.")}
    columns={[t("Project", "المشروع"), t("Student", "الطالب"), t("Learning path", "مسار التعلّم"), t("Submissions", "التسليمات"), t("Status", "الحالة")]}
    filters={{ status: status || undefined, project_id: projectId || undefined }}
    filterControls={(resetPage) => <><label>{t("Status", "الحالة")} <select value={status} onChange={(event) => { setStatus(event.target.value); resetPage(); }}>
      <option value="">{t("All statuses", "كل الحالات")}</option>{statuses(t).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
    </select></label>{projectId && <button className="btn btn-outline" onClick={() => { setParams({}); resetPage(); }}>{t("Show all projects", "عرض كل المشاريع")}</button>}</>}
    cells={(row) => <><th scope="row">{row.title}</th><td>{row.enrollment?.user?.name}</td><td>{row.enrollment?.path?.title}</td>
      <td>{row.submissions_count}</td><td><AdminStatus value={row.status} /></td></>}
    details={(row) => <>
      <p>{row.description}</p>
      <ProposalReview project={row} />
      {row.ai_feedback && <section><h3>{t("Instructor feedback", "ملاحظات المدرّس")}</h3><p>{row.ai_feedback}</p></section>}
      <h3>{t("Submissions", "التسليمات")}</h3>
      {row.submissions.length ? <ul>{row.submissions.map((item) => <li key={item.id}>
        <p>{new Date(item.submitted_at).toLocaleString()} <AdminStatus value={item.status} /></p>
        <p>{t("Repository", "مستودع الشفرة")} <span className="admin-break-word">{item.repo_url}</span>{item.commit_sha && ` · ${item.commit_sha}`}</p>
        <p>{t("Build", "البناء")} {outcome(t, item.build_passed)} {t("· Tests", "· الاختبارات")} {outcome(t, item.tests_passed)}</p>
        {item.ai_summary && <p>{item.ai_summary}</p>}
      </li>)}</ul> : <p>{t("No project submissions.", "لا توجد تسليمات للمشروع.")}</p>}
    </>}
  />;
}

function outcome(t, result) {
  if (result === null) return t("pending", "قيد الانتظار");
  return result ? t("passed", "ناجح") : t("failed", "فشل");
}
