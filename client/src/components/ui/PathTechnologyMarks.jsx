import { faRoute } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "./SharedUi";
import TechnologyMark from "./TechnologyMark";

export default function PathTechnologyMarks({ path, size = "md", primaryOnly = false }) {
  const technologies = path.technology_keys ?? [];
  const visible = primaryOnly ? technologies.slice(0, 1) : technologies;

  return <span className="path-technology-marks">
    {visible.length > 0
      ? visible.map((technology) => <TechnologyMark key={technology} technology={technology} size={size} />)
      : <span className={"sp-tech-mark size-" + size}><Icon icon={faRoute} /></span>}
  </span>;
}
