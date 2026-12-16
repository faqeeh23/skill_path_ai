import { useState } from "react";
import { Link, useLocation } from "react-router";
import { Header, Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { Pagination, ResourceState, StatusPill } from "../../learning/components/FeatureUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";

export default function Notifications({ instructor = false }) {
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const resource = useResource(`/api/notifications?page=${page}&unread=${Number(unread)}`, 30000);
  const { pathname } = useLocation();
  const allowedPrefix = instructor ? "/instructor/" : pathname.startsWith("/admin") ? "/admin/" : "/dashboard/";
  const rows = resource.data?.data ?? [];
  const count = resource.data?.unread_count ?? 0;

  async function read() {
    setBusy(true);
    setNotice(null);
    try {
      await getCsrfCookie();
      await api.put("/api/notifications/read");
      setPage(1);
      resource.refresh();
      setNotice({ message: "All notifications marked as read." });
    } catch {
      setNotice({ error: true, message: "Unable to mark notifications as read." });
    } finally {
      setBusy(false);
    }
  }

  function filter(value) {
    setUnread(value);
    setPage(1);
  }

  return (
    <>
      <Header title="Notifications" action={
        <button type="button" className="btn btn-outline" disabled={busy || count === 0} onClick={read}>
          {busy ? "Updating…" : instructor ? "Mark all as read" : "Mark all read"}
        </button>
      }>
        {instructor ? "Follow updates on videos and assessment drafts." : "Updates about your learning and content."}
      </Header>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {instructor ? <div className="sp-actions instructor-notification-filters" aria-label="Filter notifications" role="group">
        <button type="button" className={unread ? "btn btn-outline" : "btn btn-primary"} aria-pressed={!unread} onClick={() => filter(false)}>All updates</button>
        <button type="button" className={unread ? "btn btn-primary" : "btn btn-outline"} aria-pressed={unread} onClick={() => filter(true)}>Unread{count > 0 ? ` (${count})` : ""}</button>
      </div> : <label className="sp-check"><input type="checkbox" checked={unread} onChange={(event) => filter(event.target.checked)} /> Unread only</label>}
      <ResourceState resource={resource}>
        <section className={instructor ? "instructor-list" : "sp-panel"} aria-label="Updates">
          {rows.map((notification) => (
            <article className={instructor ? "instructor-row instructor-notification" : "sp-list-row"} key={notification.id} data-unread={!notification.read_at}>
              <div>
                <h2>{notification.data.title ?? "Learning update"}{instructor && !notification.read_at && <span className="instructor-unread-label">Unread</span>}</h2>
                <p>{notification.data.message}</p>
                <time dateTime={notification.created_at}>
                  {new Date(notification.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </div>
              {notification.data.action_url?.startsWith(allowedPrefix) &&
                <Link className="btn btn-outline" to={notification.data.action_url}>Open update</Link>}
              {!instructor && <StatusPill value={notification.read_at ? "read" : "new"} />}
            </article>
          ))}
          {rows.length === 0 && <div className="instructor-empty"><h3>{unread ? "You’re caught up" : "No notifications yet"}</h3>
            <p>{unread ? "You have no unread updates." : "New updates will appear here."}</p>
          </div>}
        </section>
        <Pagination data={resource.data} page={page} setPage={setPage} />
      </ResourceState>
    </>
  );
}
