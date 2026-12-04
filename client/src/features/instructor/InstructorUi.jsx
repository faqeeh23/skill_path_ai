export function InstructorFilters({ list, searchLabel, options, refresh }) {
  return (
    <div className="instructor-filters sp-toolbar">
      <form
        className="instructor-search"
        key={list.search}
        onSubmit={(event) => {
          event.preventDefault();
          list.setSearch(new FormData(event.currentTarget).get("search").trim());
        }}
      >
        <label>
          {searchLabel}
          <input type="search" name="search" maxLength={100} defaultValue={list.search} />
        </label>
        <button className="btn btn-outline">Search</button>
        {list.search && (
          <button type="button" className="btn btn-outline" onClick={() => list.setSearch("")}>
            Clear search
          </button>
        )}
      </form>
      {options && (
        <label>
          Status
          <select value={list.filter} onChange={(event) => list.setFilter(event.target.value)}>
            {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
      {refresh && <button type="button" className="btn btn-outline" onClick={refresh}>Refresh</button>}
    </div>
  );
}
