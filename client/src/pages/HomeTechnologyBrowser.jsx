import { useId, useState } from "react";
import { Link } from "react-router";
import TechnologyMark from "../components/ui/TechnologyMark";
import { technologyIcon } from "../components/ui/technologyIcons";

export default function HomeTechnologyBrowser({ paths }) {
  const [selection, setSelection] = useState(null);
  const headingId = useId();
  const groupName = useId();
  const pathsByTechnology = new Map();

  for (const path of paths) {
    for (const key of new Set(path.technology_keys ?? [])) {
      const matches = pathsByTechnology.get(key);
      if (matches) matches.push(path);
      else pathsByTechnology.set(key, [path]);
    }
  }

  const technologies = Array.from(pathsByTechnology.keys(), technologyIcon)
    .sort((a, b) => a.name.localeCompare(b.name));
  const active = technologies.find(({ key }) => key === selection) ?? technologies[0];
  if (!active) return null;

  return (
    <section id="technologies" className="lh-technologies" aria-labelledby={headingId}>
      <div className="lh-shell">
        <h2 id={headingId}>Find a path by technology</h2>
        <div className="lh-tech-browser">
          <fieldset className="lh-tech-options">
            <legend className="lh-tech-visually-hidden">Choose a technology</legend>
            {technologies.map(({ key, name }) => (
              <label key={key} className="lh-tech-option">
                <input className="lh-tech-visually-hidden" type="radio" name={groupName}
                  value={key} checked={key === active.key} onChange={() => setSelection(key)} />
                <span className="lh-tech-choice">
                  <TechnologyMark technology={key} size="xs" />
                  <span>{name}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="lh-tech-matches">
            <h3 aria-live="polite">{active.name} paths</h3>
            <ul>
              {pathsByTechnology.get(active.key).map((path) => (
                <li key={path.slug}>
                  <Link to={"/paths/" + path.slug}>{path.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
