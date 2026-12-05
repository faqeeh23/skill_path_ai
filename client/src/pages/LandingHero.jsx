import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faRoute, faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";
import PathTechnologyMarks from "../components/ui/PathTechnologyMarks";
import "../styles/LandingHero.css";

function PathPreview({ path, status }) {
  return (
    <aside className="landing-path" aria-label="Selected learning path">
      <div className="landing-path-caption">
        <span>Explore your direction</span>
        <FontAwesomeIcon icon={faRoute} aria-hidden="true" />
      </div>
      {path ? (
        <>
          <div className="landing-path-heading">
            <PathTechnologyMarks path={path} size="lg" primaryOnly />
            <p>{path.career_goal?.name || "Learning path"}</p>
            <h2>{path.title}</h2>
          </div>
          <p className="landing-path-description">{path.description}</p>
          <div className="landing-path-outline">
            <span>Inside this path</span>
            <span>{path.skills?.length ?? 0} skills</span>
          </div>
          <ul className="landing-path-skills">
            {(path.preview_skills ?? []).slice(0, 3).map((skill) => (
              <li key={skill.id}><span aria-hidden="true" />{skill.name}</li>
            ))}
          </ul>
          <Link className="landing-path-link" to={"/paths/" + path.slug}>
            Explore this path
            <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
          </Link>
        </>
      ) : (
        <div className="landing-path-empty">
          <h2>Start with a direction.</h2>
          <p role={status === "failed" ? "alert" : "status"}>
            {status === "loading" ? "Loading learning paths…" : status === "failed"
              ? "Learning paths could not be loaded. Open the catalog to try again."
              : "New learning paths will appear in the catalog when available."}
          </p>
          <Link className="landing-path-link" to="/paths">Open the catalog</Link>
        </div>
      )}
    </aside>
  );
}

export default function LandingHero({ paths, selected, catalogStatus, goal, feedback, onChoose, onSubmit, onGoalChange }) {
  return (
    <section className="landing-editorial" aria-labelledby="home-heading">
      <div className="landing-editorial-frame">
        <div className="landing-editorial-grid">
          <div className="landing-introduction">
            <p className="landing-introduction-title">A little direction changes everything.</p>
            <p>Choose your goal. Find the gaps. Spend your time on the skills that move you forward.</p>
            <Link className="landing-start" to="/register">
              Start learning
              <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
            </Link>
            <a className="landing-how-link" href="#how-it-works">See how it works</a>
          </div>
          <div className="landing-statement">
            <span className="landing-statement-brand">
              <FontAwesomeIcon icon={faRoute} aria-hidden="true" /> SkillPath AI
            </span>
            <h1 id="home-heading">Make your next skill count.</h1>
            <p>Learning shaped around you.</p>
          </div>
          <PathPreview path={selected} status={catalogStatus} />
          <div className="landing-signature">
            <span className="landing-wordmark" aria-hidden="true">SkillPath<span>AI</span></span>
            <div className="landing-signature-notes">
              <span>Find your starting point.<br />Build from what you know.</span>
              <span>Assess. Learn. Practice.</span>
            </div>
          </div>
        </div>
        <div className="landing-discovery">
          <form className="landing-search" onSubmit={onSubmit}>
            <label htmlFor="goal-input">What do you want to learn?</label>
            <div className="landing-search-controls">
              <input id="goal-input" name="goal" value={goal}
                onChange={(event) => onGoalChange(event.target.value)}
                placeholder="Search a skill or career goal" autoComplete="off" maxLength={160} required />
              <button type="submit">Find my path <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></button>
            </div>
          </form>
          <div className="landing-path-choices" role="group" aria-label="Choose a learning path">
            <span>Or explore a direction</span>
            {paths.slice(0, 4).map((path) => (
              <button key={path.slug} type="button" onClick={() => onChoose(path)} aria-pressed={selected?.slug === path.slug}>
                <PathTechnologyMarks path={path} size="xs" primaryOnly />{path.title}
              </button>
            ))}
            {!paths.length && <Link to="/paths">Browse the catalog</Link>}
          </div>
          <p className="landing-search-feedback" role="status" aria-live="polite">{feedback}</p>
        </div>
      </div>
    </section>
  );
}
