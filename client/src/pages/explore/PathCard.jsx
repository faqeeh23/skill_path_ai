import TechnologyMark from "../../components/ui/TechnologyMark";
import CareerGoalLabel from "../../components/ui/CareerGoalLabel";
import { pathIcon, rootSkills } from "./pathPresentation";
import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faCode,
  faChartPie,
  faPalette,
  faShieldHalved,
  faFolder,
} from "@fortawesome/free-solid-svg-icons";

function getCategoryIcon(cat) {
  const c = cat.toLowerCase();
  if (c.includes("dev") || c.includes("web") || c.includes("code"))
    return faCode;
  if (c.includes("data") || c.includes("analy") || c.includes("sql"))
    return faChartPie;
  if (c.includes("design") || c.includes("ui") || c.includes("ux"))
    return faPalette;
  if (c.includes("cyber") || c.includes("secur")) return faShieldHalved;
  return faFolder;
}

export default function PathCard({ path, basePath = "/paths" }) {
  const technologies = rootSkills(path);
  const extra = technologies.length - 4;
  const category = path.career_goal.name;
  return (
    <article className="path-card">
      <div className="path-card-top">
        <div className="path-identity">
          <TechnologyMark technology={path.slug} iconUrl={pathIcon(path)} />
          <CareerGoalLabel className="path-category" goal={path.career_goal} fallback={
            <FontAwesomeIcon icon={getCategoryIcon(category)} className="category-icon" aria-hidden="true" />
          } />
        </div>
      </div>
      <h3>{path.title}</h3>
      <p className="path-description">{path.description}</p>
      {technologies.length > 0 && <ul className="path-skills" aria-label="Technology skills">
        {technologies.slice(0, 4).map((skill) => (
          <li key={skill.id}>
            <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="xs" />
            <span>{skill.name}</span>
          </li>
        ))}
        {extra > 0 && <li className="more">+{extra}</li>}
      </ul>}
      <div className="path-card-footer">
        <Link
          to={`${basePath}/${path.slug}`}
          className="path-link"
          aria-label={`View ${path.title} path`}
        >
          <span>View path</span>
          <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
