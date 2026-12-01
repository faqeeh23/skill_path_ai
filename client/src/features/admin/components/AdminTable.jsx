import { useEffect, useState } from "react";
import { adminError, getAdmin } from "../services/adminService";

export default function AdminTable({ resource, title, columns, filters, version = 0, renderRow, filterControls }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [state, setState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const params = JSON.stringify({ ...filters, page, search: search.trim() || undefined });
  const request = JSON.stringify([resource, params, version, attempt]);
  const result = state?.request === request ? state : null;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await getAdmin(resource, { params: JSON.parse(params), signal: controller.signal });
        if (controller.signal.aborted) return;
        if (data.current_page > data.last_page) {
          setPage(data.last_page);
          return;
        }
        setState({ request, data });
      } catch (error) {
        if (!controller.signal.aborted) setState({ request, error: adminError(error, "Unable to load records.") });
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, resource, params]);

  return (
    <>
      <div className="sp-toolbar admin-record-toolbar">
        <label>Search <input type="search" value={search} maxLength={100} onChange={(event) => {
          setPage(1);
          setSearch(event.target.value);
        }} /></label>
        {filterControls?.(() => setPage(1))}
      </div>
      {!result && <p role="status">Loading {title.toLowerCase()}…</p>}
      {result?.error && <div className="sp-panel"><p role="alert">{result.error}</p>
        <button className="btn btn-outline" onClick={() => setAttempt(attempt + 1)}>Try again</button></div>}
      {result?.data && (result.data.data.length ? (
        <div className="sp-panel sp-table-scroll" tabIndex={0}>
          <table>
            <caption>{title} · {result.data.total}</caption>
            <thead><tr>{columns.map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{result.data.data.map(renderRow)}</tbody>
          </table>
        </div>
      ) : <p role="status">No {title.toLowerCase()} match these filters.</p>)}
      {result?.data?.last_page > 1 && <nav className="sp-actions admin-pagination" aria-label={`${title} pagination`}>
        <button className="btn btn-outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page} of {result.data.last_page}</span>
        <button className="btn btn-outline" disabled={page >= result.data.last_page} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>
  );
}
