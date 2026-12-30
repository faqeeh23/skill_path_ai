import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useRef, useState } from "react";
import { AdminFeedback, AdminPagination, AdminResults, AdminSearch } from "./AdminData";
import { adminError, getAdmin } from "../services/adminService";

export default function AdminTable({ resource, title, columns, filters, version = 0, renderRow, filterControls }) {
  const { t } = useLanguage();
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
        if (!controller.signal.aborted) setState({ request, error });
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
      {!result && <AdminFeedback title={t(`Loading ${title.toLowerCase()}…`, `جارٍ تحميل ${title}…`)} loading />}
      {result?.error && <AdminFeedback title={t(`Couldn’t load ${title.toLowerCase()}`, `تعذّر تحميل ${title}`)} error
        action={<button type="button" className="btn btn-outline" onClick={() => setAttempt((value) => value + 1)}>{t("Try again", "حاول مجدداً")}</button>}>
        {adminError(result.error, t("Unable to load records.", "تعذّر تحميل السجلات."))}
      </AdminFeedback>}
      {data && (data.data.length ? <>
        <AdminResults focusRef={resultsRegion} title={title} summary={`${data.from}–${data.to} ${t("of", "من")} ${data.total.toLocaleString(t("en", "ar"))}`} columns={columns}>
          {data.data.map(renderRow)}
        </AdminResults>
        <AdminPagination title={title} data={data} onPageChange={changePage} />
      </> : <AdminFeedback title={isFiltered ? t("No matching records", "لا توجد سجلات مطابقة") : t(`No ${title.toLowerCase()} yet`, `لا توجد سجلات في ${title} بعد`)}
        action={search && <button type="button" className="btn btn-outline" onClick={() => changeSearch("")}>{t("Clear search", "مسح البحث")}</button>}>
        {isFiltered && t("Try a different search or adjust the filters.", "جرّب بحثاً مختلفاً أو عدّل عوامل التصفية.")}
      </AdminFeedback>)}
    </div>
  );
}
