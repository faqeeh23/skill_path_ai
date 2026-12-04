import { Empty, Notice } from "../../../components/ui/SharedUi";
export function StatusPill({ value, label }) {
  return (
    <span className="learning-status" data-status={value}>
      {label ?? String(value ?? "Not started").replaceAll("_", " ")}
    </span>
  );
}
export function ResourceState({ resource, empty = false, children }) {
  if (resource.loading)
    return (
      <div className="sp-panel learning-loading" role="status">
        Loading your workspace…
      </div>
    );
  if (resource.error)
    return (
      <section className="sp-panel">
        <Notice error>{resource.error}</Notice>
        <button className="btn btn-outline" onClick={resource.refresh}>
          Try again
        </button>
      </section>
    );
  if (empty)
    return (
      <Empty title="Nothing here yet">
        New records will appear here as you use the platform.
      </Empty>
    );
  return children;
}
export function Pagination({ data, page, setPage }) {
  if (!data?.last_page || data.last_page < 2) return null;
  return (
    <nav className="learning-pagination" aria-label="Results pages">
      <button
        className="btn btn-outline"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
      >
        Previous
      </button>
      <span>
        Page {page} of {data.last_page}
      </span>
      <button
        className="btn btn-outline"
        disabled={page >= data.last_page}
        onClick={() => setPage(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
