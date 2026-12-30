import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useRef, useState } from "react";
import { faChalkboardUser, faGraduationCap, faUsers } from "@fortawesome/free-solid-svg-icons";
import { Link } from "react-router";
import { Header, Icon, Notice } from "../../../components/ui/SharedUi";
import { useAuth } from "../../../hooks/useAuth";
import { listUsers } from "../services/userService";
import { adminError, getAdmin } from "../services/adminService";
import UserEditor from "./UserEditor";
import InstructorSection from "./InstructorSection";
import { AdminFeedback, AdminPagination, AdminResults, AdminSearch, AdminStatus } from "./AdminData";
import AdminPanelHeading from "./AdminPanelHeading";
import useAdminPanelFocus from "../hooks/useAdminPanelFocus";

const emptyFilters = { search: "", role: "", is_active: "", verified: "" };

export default function UserDirectory({ instructorsOnly = false, studentsOnly = false }) {
  const { t } = useLanguage();
  const { user, refreshUser } = useAuth();
  const [draft, setDraft] = useState(emptyFilters);
  const [request, setRequest] = useState({ filters: emptyFilters, page: 1 });
  const [result, setResult] = useState(null);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [profileId, setProfileId] = useState(null);
  const [profile, setProfile] = useState(null);
  const { remember, restore } = useAdminPanelFocus();
  const fixedRole = instructorsOnly ? "instructor" : studentsOnly ? "student" : "";
  const title = instructorsOnly ? t("Instructors", "المدرّسون") : studentsOnly ? t("Students", "الطلاب") : t("Users", "المستخدمون");
  const current = result?.request === request ? result : null;
  const data = current?.data;
  const resultsRegion = useRef(null);
  const focusResults = useRef(false);

  useEffect(() => {
    if (!current || !focusResults.current) return;
    focusResults.current = false;
    resultsRegion.current?.focus();
  }, [current]);

  useEffect(() => {
    const controller = new AbortController();
    const filters = { ...request.filters, page: request.page };
    if (fixedRole) filters.role = fixedRole;
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ""));

    listUsers(params, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (request.page > data.last_page) {
          setRequest((previous) => previous === request ? { ...previous, page: data.last_page } : previous);
          return;
        }
        setResult({ request, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ request, error: error.response?.data?.message ?? "Unable to load accounts. Try again." });
        }
      });

    return () => controller.abort();
  }, [fixedRole, request]);

  useEffect(() => {
    if (!profileId) return;
    const controller = new AbortController();
    getAdmin(`users/${profileId}`, { signal: controller.signal })
      .then((account) => { if (!controller.signal.aborted) setProfile(account); })
      .catch((error) => {
        if (!controller.signal.aborted) setProfile({ error: adminError(error, "Unable to load account activity.") });
      });
    return () => controller.abort();
  }, [profileId]);

  function applyFilters(event) {
    event.preventDefault();
    setRequest({ filters: { ...draft, search: draft.search.trim() }, page: 1 });
  }

  function clearFilters() {
    setDraft(emptyFilters);
    setRequest({ filters: emptyFilters, page: 1 });
  }

  function closeEditor() {
    setEditing(null);
    restore();
  }

  function closeProfile() {
    setProfileId(null);
    restore();
  }

  function handleSave(account) {
    closeEditor();
    setNotice(t("Account updated.", "تم تحديث الحساب."));
    setRequest((previous) => ({ ...previous }));
    setProfileId(null);
    if (account.id === user.id) void refreshUser().catch(() => {});
  }

  return (
    <>
      <Header title={<><Icon icon={instructorsOnly ? faChalkboardUser : studentsOnly ? faGraduationCap : faUsers} /> {title}</>}>
        {studentsOnly ? t("Review learner accounts, enrollments, and access.", "راجع حسابات الطلاب والتحاقاتهم وصلاحيات الوصول.")
          : instructorsOnly ? t("Manage teaching accounts and review the lessons and assessments they own.", "أدر حسابات المدرّسين وراجع دروسهم وتقييماتهم.")
          : t("Find accounts and manage roles and access.", "ابحث عن الحسابات وأدر الأدوار والصلاحيات.")}
      </Header>

      <div className="admin-data-view">
      {instructorsOnly && <InstructorSection directory onCreated={clearFilters} />}
      <form className="sp-toolbar admin-record-toolbar admin-user-filters" onSubmit={applyFilters}>
        <AdminSearch value={draft.search} placeholder={t("Name or email…", "الاسم أو البريد الإلكتروني…")} onChange={(search) => setDraft({ ...draft, search })} />
        {!fixedRole && (
          <label>
            {t("Role", "الدور")}
            <select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>
              <option value="">{t("All roles", "كل الأدوار")}</option>
              <option value="student">{t("Student", "طالب")}</option>
              <option value="instructor">{t("Instructor", "مدرّس")}</option>
              <option value="admin">{t("Admin", "مدير")}</option>
            </select>
          </label>
        )}
        <label>
          {t("Account status", "حالة الحساب")}
          <select value={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.value })}>
            <option value="">{t("All statuses", "كل الحالات")}</option>
            <option value="1">{t("Active", "نشط")}</option>
            <option value="0">{t("Inactive", "غير نشط")}</option>
          </select>
        </label>
        <label>{t("Email verification", "تأكيد البريد")}
          <select value={draft.verified} onChange={(event) => setDraft({ ...draft, verified: event.target.value })}>
            <option value="">{t("All accounts", "كل الحسابات")}</option><option value="1">{t("Verified", "مؤكد")}</option><option value="0">{t("Unverified", "غير مؤكد")}</option>
          </select>
        </label>
        <div className="sp-actions">
          <button className="btn btn-primary" type="submit">{t("Apply filters", "تطبيق المرشحات")}</button>
          <button className="btn btn-outline" type="button" onClick={clearFilters}>{t("Clear", "مسح")}</button>
        </div>
      </form>

      {notice && <p className="sp-notice" role="status">{notice}</p>}
      {profileId && <section className="sp-panel admin-editor" aria-labelledby="admin-account-detail">
        <AdminPanelHeading id="admin-account-detail" title={profile?.name ?? t("Account details", "تفاصيل الحساب")} onClose={closeProfile} />
        {!profile && <p role="status">{t("Loading account details…", "جارٍ تحميل تفاصيل الحساب…")}</p>}
        <Notice error>{profile?.error}</Notice>
        {profile?.id && <>
          <p>{profile.email} · {profile.email_verified_at ? t("Verified", "مؤكد") : t("Unverified", "غير مؤكد")} · {t("Joined", "تاريخ الانضمام")} {new Date(profile.created_at).toLocaleDateString(t("en", "ar"))}</p>
          {profile.role === "student" && <Link to={`/admin/enrollments?user_id=${profile.id}`}>{t("View enrollments", "عرض الالتحاقات")} ({profile.enrollments_count})</Link>}
          {profile.role === "instructor" && <p><Link to={`/admin/content?instructor_id=${profile.id}`}>{t("View lessons", "عرض الدروس")} ({profile.instructed_lessons_count})</Link> ·
            {profile.created_quizzes_count} {t("assessments created", "تقييمات أنشأها")} · {profile.reviewed_quizzes_count} {t("reviewed", "تقييمات راجعها")}</p>}
        </>}
      </section>}
      {editing && (
        <UserEditor key={editing.id} user={editing} isSelf={editing.id === user.id}
          onSave={handleSave} onCancel={closeEditor} />
      )}
      {!current && <AdminFeedback title={t("Loading accounts…", "جارٍ تحميل الحسابات…")} loading />}
      {current?.error && <AdminFeedback title={t("Couldn’t load accounts", "تعذّر تحميل الحسابات")} error
        action={<button type="button" className="btn btn-outline" onClick={() => setRequest({ ...request })}>{t("Try again", "حاول مجدداً")}</button>}>
        {current.error}
      </AdminFeedback>}
      {data && (data.data.length ? (
        <>
          <AdminResults focusRef={resultsRegion} title={title} summary={`${data.from}–${data.to} ${t("of", "من")} ${data.total.toLocaleString(t("en", "ar"))}`}
            columns={[t("Name", "الاسم"), t("Email", "البريد الإلكتروني"), t("Role", "الدور"), t("Status", "الحالة"), t("Email verification", "تأكيد البريد"), t("Actions", "الإجراءات")]}>
                {data.data.map((account) => (
                  <tr key={account.id}>
                    <th scope="row">{account.name}</th>
                    <td dir="ltr">{account.email}</td>
                    <td className="admin-record-status">{t(account.role, { student: "طالب", instructor: "مدرّس", admin: "مدير" }[account.role])}</td>
                    <td><AdminStatus value={account.is_active ? "active" : "inactive"} /></td>
                    <td><AdminStatus value={account.email_verified_at ? "verified" : "unverified"} /></td>
                    <td><div className="sp-actions">
                      <button type="button" aria-label={t(`Details for ${account.name}`, `التفاصيل ${account.name}`)} disabled={Boolean(editing || profileId)} onClick={(event) => {
                        remember(event.currentTarget);
                        setProfile(null);
                        setProfileId(account.id);
                      }}>{t("Details", "التفاصيل")}</button>
                      <button type="button" aria-label={t(`Edit ${account.name}`, `تعديل ${account.name}`)} disabled={Boolean(editing || profileId)}
                        onClick={(event) => { remember(event.currentTarget); setNotice(""); setEditing(account); }}>{t("Edit", "تعديل")}</button>
                    </div></td>
                  </tr>
                ))}
          </AdminResults>
          <AdminPagination title={title} data={data} onPageChange={(page) => {
            focusResults.current = true;
            setRequest({ ...request, page });
          }} />
        </>
      ) : (
        <AdminFeedback title={t("No accounts found", "لا توجد حسابات مطابقة")}
          action={<button type="button" className="btn btn-outline" onClick={clearFilters}>{t("Clear filters", "مسح المرشحات")}</button>}>
          {t("Try another name, email, or filter.", "جرّب اسماً أو بريداً أو مرشحاً آخر.")}
        </AdminFeedback>
      ))}
      </div>
    </>
  );
}
