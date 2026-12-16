import TechnologyMark from "../components/ui/TechnologyMark";
import { technologyIcon } from "../components/ui/technologyIcons";

const technologies = [
  "javascript", "typescript", "python", "php", "csharp",
  "react", "angular", "node", "laravel", "dotnet",
].map(technologyIcon);

export default function TechnologyRibbon() {
  return (
    <section className="technology-ribbon" aria-labelledby="technology-ribbon-title">
      <div className="study-width technology-ribbon-inner">
        <h2 id="technology-ribbon-title">Languages &amp; frameworks</h2>
        <ul>
          {technologies.map(({ key, name }) => (
            <li key={key}>
              <TechnologyMark technology={key} size="md" />
              <span>{name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
