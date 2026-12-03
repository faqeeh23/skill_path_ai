import TechnologyMark from "../../components/ui/TechnologyMark";
import PathTechnologyMarks from "../../components/ui/PathTechnologyMarks";
import { rootSkills } from "./pathPresentation";
import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

export default function PathCard({ path, basePath = "/paths" }) {
  const technologies = rootSkills(path);
  const extra = technologies.length - 4;
  return (
    <article className="path-card">
      <div className="path-card-top">
        <div className="path-identity">
          <PathTechnologyMarks path={path} size="sm" />
          <span className="path-category">{path.career_goal?.name}</span>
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
