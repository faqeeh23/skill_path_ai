import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import CareerGoalLabel from "../../components/ui/CareerGoalLabel";
import {
  faMagnifyingGlass,
  faLayerGroup,
  faCode,
  faChartPie,
  faPalette,
  faShieldHalved,
  faFolder,
} from "@fortawesome/free-solid-svg-icons";

function getCategoryIcon(cat) {
  const c = cat.toLowerCase();
  if (c === "all") return faLayerGroup;
  if (c.includes("dev") || c.includes("web") || c.includes("code"))
    return faCode;
  if (c.includes("data") || c.includes("analy") || c.includes("sql"))
    return faChartPie;
  if (c.includes("design") || c.includes("ui") || c.includes("ux"))
    return faPalette;
  if (c.includes("cyber") || c.includes("secur")) return faShieldHalved;
  return faFolder;
}

export default function PathFilters({
  search,
  onSearchChange,
  category,
  categories,
  onCategoryChange,
  children,
}) {
  return (
    <>
      <div className="filters-bar" role="search">
        <div className="filter-search">
          <FontAwesomeIcon
            icon={faMagnifyingGlass}
            className="filter-search-icon"
            aria-hidden="true"
          />
          <label className="filter-search-label" htmlFor="path-search">
            Search learning paths
          </label>
          <input
            id="path-search"
            type="search"
            name="q"
            value={search}
            maxLength={160}
            autoComplete="off"
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="e.g. React, SQL, or design…"
          />
        </div>

        <div className="filter-chips" role="group" aria-label="Career goal">
          {categories.map((goal) => (
            <button
              key={goal.id}
              type="button"
              aria-pressed={category === goal.name}
              className={`filter-chip ${category === goal.name ? "is-active" : ""}`}
              onClick={() => onCategoryChange(goal.name)}
            >
              <CareerGoalLabel goal={goal} fallback={
                <FontAwesomeIcon icon={getCategoryIcon(goal.name)} className="chip-icon" aria-hidden="true" />
              } />
            </button>
          ))}
        </div>
      </div>
      {children}
    </>
  );
}
