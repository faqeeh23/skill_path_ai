import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Search, Layers3, Route, BookOpen, CheckCircle2 } from "lucide-react";
import TechnologyMark from "../components/ui/TechnologyMark";
import { technologyIcon } from "../components/ui/technologyIcons";
import { filterCareerPaths } from "./careerPathFilter";

function pathTechnologies(path) {
  const roots = (path.skill_tree ?? path.skills ?? []).filter(skill => skill.parent_id == null);
  const known = new Map();
  for (const key of path.technology_keys ?? []) {
    const brand = technologyIcon(key);
    if (brand.key !== "code") known.set(brand.key, { technology: brand.key, name: brand.name });
  }
  for (const skill of roots) {
    const brand = technologyIcon(skill.catalog_key ?? skill.slug ?? skill.name);
    if (!known.has(brand.key) && brand.key !== "code") {
      known.set(brand.key, { technology: brand.key, name: brand.name, iconUrl: skill.icon_url });
    }
  }
  // The cover leads with the actual framework or language named in this path,
  // rather than giving a foundational tool such as Git the headline position.
  const title = path.title.toLowerCase();
  const priority = ["laravel","react","angular","node","django","fastapi","python","php","typescript","javascript","csharp","dotnet","postgresql","mysql","sql","html","css","git"];
  const weight = item => {
    const position = priority.indexOf(item.technology);
    const base = position < 0 ? priority.length : position;
    return (title.includes(item.name.toLowerCase()) || title.includes(item.technology) ? -100 : 0) + base;
  };
  return [...known.values()].sort((a,b)=>weight(a)-weight(b));
}

export function CareerPathCard({ path }) {
  const [imageFailed, setImageFailed] = useState(false);
  const technologies = pathTechnologies(path);
  const count = Array.isArray(path.skills) ? new Set(path.skills.map(skill => skill.id)).size : 0;
  const hasCover = typeof path.thumbnail_url === "string" && /^https:\/\//i.test(path.thumbnail_url) && !imageFailed;
  const ready = path.coverage?.curriculum_ready === true && path.coverage?.placement_ready === true;
  const waiting = path.coverage && !ready;
  return <article className="home-path-card">
    <Link to={"/paths/" + encodeURIComponent(path.slug)} className="home-path-link" aria-label={"Explore " + path.title}>
      <div className="home-path-cover" aria-hidden="true">
        {hasCover ? <img src={path.thumbnail_url} alt="" loading="lazy" onError={() => setImageFailed(true)} /> : <>
          <span className="home-path-cover-label"><Route size={14} /> Career path</span>
          <div className="home-path-cover-visual">
            <div className="home-path-cover-main">{technologies[0] ? <TechnologyMark {...technologies[0]} size="lg" /> : <Layers3 size={38}/>}</div>
            {technologies.length > 1 && <div className="home-path-cover-markers">{technologies.slice(1,4).map(technology => <span key={technology.technology}><TechnologyMark {...technology} size="md"/></span>)}</div>}
          </div>
        </>}
      </div>
      <div className="home-path-info">
        <span className="home-path-category"><Route size={14} aria-hidden="true"/>{path.career_goal?.name ?? "Learning path"}</span>
        <h3 dir="auto">{path.title}</h3>
        {path.description && <p dir="auto">{path.description}</p>}
        {technologies.length > 0 && <div className="home-path-techs" aria-label="Technologies">
          {technologies.slice(0,4).map(technology => <span key={technology.technology} className="home-path-chip"><TechnologyMark {...technology} size="xs"/>{technology.name}</span>)}
          {technologies.length > 4 && <span className="home-path-more">+{technologies.length - 4}</span>}
        </div>}
        <div className="home-path-detail">
          {count > 0 && <small><BookOpen size={14} aria-hidden="true"/>{count} {count === 1 ? "skill" : "skills"}</small>}
          {ready && <small className="home-path-ready"><CheckCircle2 size={14} aria-hidden="true"/>Ready to learn</small>}
          {waiting && <small>Roadmap preview</small>}
        </div>
        <div className="home-path-action"><span>View learning path</span><ArrowRight size={17} aria-hidden="true"/></div>
      </div>
    </Link>
  </article>;
}

export default function CareerPaths({ catalog }) {
  const [goal, setGoal] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(6);
  const goals = [...new Map(catalog.paths.filter(path=>path.career_goal).map(path=>[String(path.career_goal.id),path.career_goal.name])).entries()];
  const filtered = filterCareerPaths(catalog.paths, goal, query);
  return <section className="wrap contentSection home-path-section" id="paths" aria-labelledby="goal-input">
    <div className="home-section-heading">
      <div><h2 id="goal-input" tabIndex={-1}>Explore career paths</h2><p>Find a path for the role you want, and discover the skills you'll learn along the way.</p></div>
      <Link className="home-section-link" to="/paths">Browse all paths <ArrowRight size={17}/></Link>
    </div>
    {catalog.loaded && catalog.paths.length > 0 && <>
      <div className="home-catalog-tools">
        <label className="home-path-search"><Search size={18} aria-hidden="true"/><span className="sr-only">Find a learning path</span><input type="search" placeholder="Search paths or skills" value={query} maxLength={160} onChange={event=>{setQuery(event.target.value);setLimit(6);}}/></label>
        <div className="home-path-filters" role="group" aria-label="Filter career paths">
          <button type="button" className="home-path-filter" aria-pressed={!goal} onClick={()=>{setGoal("");setLimit(6);}}>All paths</button>
          {goals.map(([id,name])=><button key={id} type="button" className="home-path-filter" aria-pressed={goal===id} onClick={()=>{setGoal(id);setLimit(6);}}>{name}</button>)}
        </div>
      </div>
      <div className="home-path-results"><small role="status">{filtered.length} {filtered.length === 1 ? "path" : "paths"} available</small>{(query || goal) && <button type="button" className="link" onClick={()=>{setQuery("");setGoal("");setLimit(6);}}>Clear filters</button>}</div>
      {filtered.length > 0 ? <div className="home-path-grid">{filtered.slice(0,limit).map(path=><CareerPathCard path={path} key={path.slug}/>)}</div> : <div className="home-catalog-empty"><Search size={24}/><h3>No matching paths</h3><p>Try another skill or clear your filters.</p></div>}
      {filtered.length > limit && <div className="home-path-show"><button type="button" className="btn btn-outline" onClick={()=>setLimit(n=>n+6)}>Show more paths</button></div>}
    </>}
    {!catalog.loaded && !catalog.error && <p className="home-catalog-empty" role="status">Loading published paths...</p>}
    {catalog.loaded && !catalog.paths.length && <p className="home-catalog-empty" role="status">There are no published paths yet.</p>}
    {catalog.error && <div className="home-catalog-empty"><p role="status">The learning catalog is temporarily unavailable.</p><button type="button" className="btn btn-outline" onClick={catalog.retry}>Retry catalog</button></div>}
  </section>;
}
