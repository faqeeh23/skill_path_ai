import TechnologyMark from "../../components/ui/TechnologyMark";
import PathTechnologyMarks from "../../components/ui/PathTechnologyMarks";
import { rootSkills } from "./pathPresentation";
import { Button } from "../../components/ui/WorkspacePrimitives";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

export default function PathCard({ path, basePath = "/paths", ...panelProps }) {
  const technologies = rootSkills(path);

  return (
    <article className="pathFeature" {...panelProps}>
      <div className="path-identity">
        <PathTechnologyMarks path={path} size="sm" />
        <span className="path-category">{path.career_goal?.name}</span>
      </div>
      <h3>{path.title}</h3>
      <p className="path-description">{path.description}</p>
      {technologies.length > 0 && <ul className="path-skills" aria-label="Technology skills">
        {technologies.map((skill) => (
          <li key={skill.id}>
            <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="xs" />
            <span>{skill.name}</span>
          </li>
        ))}
      </ul>}
      <Button
        to={`${basePath}/${path.slug}`}
        className="path-action"
        aria-label={`View ${path.title} path`}
      >
        <span>View path</span>
        <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
      </Button>
    </article>
  );
}
