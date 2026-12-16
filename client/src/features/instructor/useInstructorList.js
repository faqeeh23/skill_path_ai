import { useSearchParams } from "react-router";

export function useInstructorList(endpoint, { filterName = "status", ...fixedParams } = {}) {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const filter = params.get("filter") ?? "";
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  const query = new URLSearchParams({ page, ...fixedParams });
  if (search) query.set("search", search);
  if (filter) query.set(filterName, filter);

  function change(name, value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (name !== "page") next.delete("page");
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    });
  }

  return {
    url: `/api/instructor/${endpoint}?${query}`,
    params,
    setParams,
    search,
    filter,
    page,
    clearFilters: () => setParams((current) => {
      const next = new URLSearchParams(current);
      ["search", "filter", "page"].forEach((key) => next.delete(key));
      return next;
    }),
    setPage: (value) => change("page", value === 1 ? "" : value),
    setSearch: (value) => change("search", value),
    setFilter: (value) => change("filter", value),
  };
}
