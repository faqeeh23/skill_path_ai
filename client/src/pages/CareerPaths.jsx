import { Link } from "react-router";
import PathSelector from "./explore/PathSelector";

export default function CareerPaths({ catalog, paused }) {
  return <section className="wrap contentSection" id="paths" aria-labelledby="goal-input">
    <div className="sectionIntro">
      <h2 id="goal-input" tabIndex={-1}>Choose a career path.</h2>
      <p>Explore the skills and review the roadmap for your career goal.</p>
      <Link className="link" to="/paths">Browse all paths</Link>
    </div>
    {!catalog.loaded && !catalog.error && <p role="status">Loading published paths…</p>}
    <PathSelector paths={catalog.paths} paused={paused} />
    {catalog.loaded && !catalog.paths.length && <p role="status">There are no published paths yet.</p>}
    {catalog.error && <p role="status">Live catalog links are unavailable. <button className="link" onClick={catalog.retry}>Retry catalog</button></p>}
  </section>;
}
