import { useEffect, useRef, useState } from "react";
import { AdminFeedback, AdminPagination, AdminResults, AdminSearch } from "./AdminData";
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

  const data = result?.data;
  const resultsRegion = useRef(null);
  const focusResults = useRef(false);

  useEffect(() => {
    if (!result || !focusResults.current) return;
    focusResults.current = false;
    resultsRegion.current?.focus();
  }, [result]);
  const isFiltered = Boolean(search.trim()) || Object.values(filters ?? {}).some(Boolean);

  function changeSearch(value) {
    setPage(1);
    setSearch(value);
  }

  function changePage(next) {
    focusResults.current = true;
    setPage(next);
  }

  return (
    <div className="admin-data-view">
      <div className="sp-toolbar admin-record-toolbar">
        <AdminSearch value={search} onChange={changeSearch} />
        {filterControls?.(() => setPage(1))}
      </div>
      {!result && <AdminFeedback title={`Loading ${title.toLowerCase()}…`} loading />}
      {result?.error && <AdminFeedback title={`Couldn’t load ${title.toLowerCase()}`} error
        action={<button type="button" className="btn btn-outline" onClick={() => setAttempt((value) => value + 1)}>Try again</button>}>
        {result.error}
      </AdminFeedback>}
      {data && (data.data.length ? <>
        <AdminResults focusRef={resultsRegion} title={title} summary={`${data.from}–${data.to} of ${data.total.toLocaleString()}`} columns={columns}>
          {data.data.map(renderRow)}
        </AdminResults>
        <AdminPagination title={title} data={data} onPageChange={changePage} />
      </> : <AdminFeedback title={isFiltered ? "No matching records" : `No ${title.toLowerCase()} yet`}
        action={search && <button type="button" className="btn btn-outline" onClick={() => changeSearch("")}>Clear search</button>}>
        {isFiltered && "Try a different search or adjust the filters."}
      </AdminFeedback>)}
    </div>
  );
}
