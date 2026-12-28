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
  const title = instructorsOnly ? "Instructors" : studentsOnly ? "Students" : "Users";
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
    setNotice("Account updated.");
    setRequest((previous) => ({ ...previous }));
    setProfileId(null);
    if (account.id === user.id) void refreshUser().catch(() => {});
  }

  return (
    <>
      <Header title={<><Icon icon={instructorsOnly ? faChalkboardUser : studentsOnly ? faGraduationCap : faUsers} /> {title}</>}>
        {studentsOnly ? "Review learner accounts, enrollments, and access."
          : instructorsOnly ? "Manage teaching accounts and review the lessons and assessments they own."
          : "Find accounts and manage roles and access."}
      </Header>

      <div className="admin-data-view">
      {instructorsOnly && <InstructorSection directory onCreated={clearFilters} />}
      <form className="sp-toolbar admin-record-toolbar admin-user-filters" onSubmit={applyFilters}>
        <AdminSearch value={draft.search} placeholder="Name or email…" onChange={(search) => setDraft({ ...draft, search })} />
        {!fixedRole && (
          <label>
            Role
            <select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>
              <option value="">All roles</option>
              <option value="student">Student</option>
              <option value="instructor">Instructor</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        )}
        <label>
          Account status
          <select value={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.value })}>
            <option value="">All statuses</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
        </label>
        <label>Email verification
          <select value={draft.verified} onChange={(event) => setDraft({ ...draft, verified: event.target.value })}>
            <option value="">All accounts</option><option value="1">Verified</option><option value="0">Unverified</option>
          </select>
        </label>
        <div className="sp-actions">
          <button className="btn btn-primary" type="submit">Apply filters</button>
          <button className="btn btn-outline" type="button" onClick={clearFilters}>Clear</button>
        </div>
      </form>

      {notice && <p className="sp-notice" role="status">{notice}</p>}
      {profileId && <section className="sp-panel admin-editor" aria-labelledby="admin-account-detail">
        <AdminPanelHeading id="admin-account-detail" title={profile?.name ?? "Account details"} onClose={closeProfile} />
        {!profile && <p role="status">Loading account details…</p>}
        <Notice error>{profile?.error}</Notice>
        {profile?.id && <>
          <p>{profile.email} · {profile.email_verified_at ? "Verified" : "Unverified"} · Joined {new Date(profile.created_at).toLocaleDateString()}</p>
          {profile.role === "student" && <Link to={`/admin/enrollments?user_id=${profile.id}`}>View enrollments ({profile.enrollments_count})</Link>}
          {profile.role === "instructor" && <p><Link to={`/admin/content?instructor_id=${profile.id}`}>View lessons ({profile.instructed_lessons_count})</Link> ·
            {profile.created_quizzes_count} assessments created · {profile.reviewed_quizzes_count} reviewed</p>}
        </>}
      </section>}
      {editing && (
        <UserEditor key={editing.id} user={editing} isSelf={editing.id === user.id}
          onSave={handleSave} onCancel={closeEditor} />
      )}
      {!current && <AdminFeedback title="Loading accounts…" loading />}
      {current?.error && <AdminFeedback title="Couldn’t load accounts" error
        action={<button type="button" className="btn btn-outline" onClick={() => setRequest({ ...request })}>Try again</button>}>
        {current.error}
      </AdminFeedback>}
      {data && (data.data.length ? (
        <>
          <AdminResults focusRef={resultsRegion} title={title} summary={`${data.from}–${data.to} of ${data.total.toLocaleString()}`}
            columns={["Name", "Email", "Role", "Status", "Email verification", "Actions"]}>
                {data.data.map((account) => (
                  <tr key={account.id}>
                    <th scope="row">{account.name}</th>
                    <td>{account.email}</td>
                    <td className="admin-record-status">{account.role}</td>
                    <td><AdminStatus value={account.is_active ? "active" : "inactive"} /></td>
                    <td><AdminStatus value={account.email_verified_at ? "verified" : "unverified"} /></td>
                    <td><div className="sp-actions">
                      <button type="button" aria-label={`View ${account.name}`} disabled={Boolean(editing || profileId)} onClick={(event) => {
                        remember(event.currentTarget);
                        setProfile(null);
                        setProfileId(account.id);
                      }}>Details</button>
                      <button type="button" aria-label={`Edit ${account.name}`} disabled={Boolean(editing || profileId)}
                        onClick={(event) => { remember(event.currentTarget); setNotice(""); setEditing(account); }}>Edit</button>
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
        <AdminFeedback title="No accounts found"
          action={<button type="button" className="btn btn-outline" onClick={clearFilters}>Clear filters</button>}>
          Try another name, email, or filter.
        </AdminFeedback>
      ))}
      </div>
    </>
  );
}
