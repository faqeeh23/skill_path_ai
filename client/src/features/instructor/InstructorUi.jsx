import { useLanguage } from "../../hooks/useLanguage";
import { useEffect, useRef } from "react";
import { faArrowRotateRight, faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../components/ui/SharedUi";
import { Pagination } from "../learning/components/FeatureUi";

export function InstructorPagination({ data, page, setPage }) {
  const { t } = useLanguage();
  if (data && page > data.last_page) {
    return (
      <div className="instructor-page-recovery">
        <p>{t("This page is outside the current results.", "هذه الصفحة خارج نطاق النتائج الحالية.")}</p>
        <button className="btn btn-outline" type="button" onClick={() => setPage(data.last_page)}>
          {t("Go to", "انتقل إلى")} {data.last_page === 1 ? t("first page", "الصفحة الأولى") : t("last available page", "آخر صفحة متاحة")}
        </button>
      </div>
    );
  }

  return <Pagination data={data} page={page} setPage={setPage} />;
}

export function InstructorFilters({ list, searchLabel, options, refresh }) {
  const { t } = useLanguage();
  const searchInput = useRef(null);
  useEffect(() => {
    if (searchInput.current) searchInput.current.value = list.search;
  }, [list.search]);

  return (
    <div className="instructor-filters sp-toolbar">
      <form
        className="instructor-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          list.setSearch(new FormData(event.currentTarget).get("search").trim());
        }}
      >
        <label>
          {searchLabel}
          <input ref={searchInput} type="search" name="search" maxLength={100} defaultValue={list.search} />
        </label>
        <button className="btn btn-ghost instructor-icon-action"><Icon icon={faMagnifyingGlass} /> {t("Search", "بحث")}</button>
      </form>
      {options && (
        <label>
          {t("Status", "الحالة")}
          <select value={list.filter} onChange={(event) => list.setFilter(event.target.value)}>
            {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
      {(list.filter || list.search) && (
        <button type="button" className="btn btn-outline" onClick={() => {
          list.clearFilters();
          searchInput.current?.focus();
        }}>{t("Clear filters", "مسح عوامل التصفية")}</button>
      )}
      {refresh && <button type="button" className="btn btn-ghost instructor-icon-action" onClick={refresh}><Icon icon={faArrowRotateRight} /> {t("Refresh", "تحديث")}</button>}
    </div>
  );
}
