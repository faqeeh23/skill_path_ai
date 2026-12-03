import { useState } from "react";
import { Header, Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import {
  ResourceState,
  StatusPill,
  Pagination,
} from "../../learning/components/FeatureUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
export default function Notifications() {
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const resource = useResource(`/api/notifications?page=${page}`, 30000);
  const rows = (resource.data?.data ?? []).filter((n) => !unread || !n.read_at);
  async function read() {
    setBusy(true);
    try {
      await getCsrfCookie();
      await api.put("/api/notifications/read");
      resource.refresh();
    } catch {
      setError("Unable to update notification status.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header
        title="Notifications"
        action={
          <button
            className="btn btn-outline"
            disabled={busy || !resource.data?.data.some((n) => !n.read_at)}
            onClick={read}
          >
            Mark all read
          </button>
        }
      >
        Updates about your learning and content.
      </Header>
      {error && <Notice error>{error}</Notice>}
      <label className="sp-check">
        <input
          type="checkbox"
          checked={unread}
          onChange={(e) => setUnread(e.target.checked)}
        />
        Unread only
      </label>
      <ResourceState resource={resource} empty={resource.data && !rows.length}>
        <section className="sp-panel">
          {rows.map((n) => (
            <article className="sp-list-row" key={n.id}>
              <div>
                <h2>{n.data.title ?? "Learning update"}</h2>
                <p>{n.data.message}</p>
                <time dateTime={n.created_at}>
                  {new Date(n.created_at).toLocaleString()}
                </time>
              </div>
              <StatusPill value={n.read_at ? "read" : "new"} />
            </article>
          ))}
        </section>
        <Pagination data={resource.data} page={page} setPage={setPage} />
      </ResourceState>
    </>
  );
}
