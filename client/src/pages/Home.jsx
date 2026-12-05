import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faArrowUpRightFromSquare,
  faRoute,
  faSliders,
  faRobot,
  faChartLine,
  faCheck,
} from "@fortawesome/free-solid-svg-icons";
import TechnologyMark from "../components/ui/TechnologyMark";
import { getCatalogPaths } from "../features/services/catalogService";
import PathTechnologyMarks from "../components/ui/PathTechnologyMarks";
import { rootSkills } from "./explore/pathPresentation";
import HomeTechnologyBrowser from "./HomeTechnologyBrowser";
import LandingHero from "./LandingHero";
import "../styles/Home.css";

const benefits = [
  {
    title: "Start with what you know.",
    text: "Use assessments to identify strengths, uncover gaps and choose the lessons that deserve your time.",
    icon: faSliders,
    label: "Skill assessments",
  },
  {
    title: "Give every lesson a purpose.",
    text: "Follow a structured curriculum connected to your career goal, with a clear next step along the way.",
    icon: faRoute,
    label: "Personalized paths",
  },
  {
    title: "Get support in the moment.",
    text: "Explore explanations, examples and practice prompts connected to the lesson in front of you.",
    icon: faRobot,
    label: "Lesson-aware tutor",
  },
  {
    title: "See the progress you make.",
    text: "Keep lesson completion, assessment evidence and practical project work together in one workspace.",
    icon: faChartLine,
    label: "Skill tracking",
  },
];
const journey = [
  {
    title: "Choose your direction",
    text: "Pick a career goal and explore a curriculum built around the technology you want to learn.",
  },
  {
    title: "Find your starting point",
    text: "Assess your skills to understand what you know and where a little practice will make a difference.",
  },
  {
    title: "Learn. Practice. Build.",
    text: "Work through lessons, check your understanding and develop a project idea with instructor feedback.",
  },
];
function Icon({ icon, ...props }) {
  return <FontAwesomeIcon icon={icon} aria-hidden="true" {...props} />;
}
export default function Home() {
  const [paths, setPaths] = useState([]);
  const [catalogStatus, setCatalogStatus] = useState("loading");
  const [selectedPath, setSelectedPath] = useState(null);
  const [goal, setGoal] = useState("");
  const [feedback, setFeedback] = useState("");
  const searchRequest = useRef(null);
  const selected = selectedPath ?? paths[0];
  const featuredPaths = paths.slice(0, 3);

  useEffect(() => {
    const controller = new AbortController();
    getCatalogPaths({}, controller.signal)
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setPaths(data);
        setCatalogStatus("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setCatalogStatus("failed"); });
    return () => {
      controller.abort();
      searchRequest.current?.abort();
    };
  }, []);

  function choose(path) {
    searchRequest.current?.abort();
    setSelectedPath(path);
    setGoal(path.title);
    setFeedback("Your path is ready to explore: " + path.title + ".");
  }
  async function submit(event) {
    event.preventDefault();
    if (!goal.trim()) return;
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    setFeedback("Searching learning paths…");
    try {
      const { data } = await getCatalogPaths({ search: goal.trim() }, controller.signal);
      if (controller.signal.aborted) return;
      if (data.length) {
        setSelectedPath(data[0]);
        setFeedback("Your path is ready to explore: " + data[0].title + ".");
      } else {
        setFeedback("No matching path found. Try searching by a skill or career goal.");
      }
    } catch {
      if (!controller.signal.aborted) setFeedback("Unable to search learning paths. Try again.");
    }
  }
  return (
    <div className="lh-home">
      <LandingHero
        paths={paths}
        selected={selected}
        catalogStatus={catalogStatus}
        goal={goal}
        feedback={feedback}
        onChoose={choose}
        onSubmit={submit}
        onGoalChange={(value) => {
          searchRequest.current?.abort();
          setFeedback("");
          setGoal(value);
        }}
      />
      <HomeTechnologyBrowser paths={paths} />
      <section
        className="lh-section lh-paths"
        id="learning-paths"
        aria-labelledby="paths-heading"
      >
        <div className="lh-shell">
          <div className="lh-section-heading">
            <div>
              <span className="lh-kicker">Find your direction</span>
              <h2 id="paths-heading">A clear path into technology.</h2>
              <p>
                Choose a curriculum with connected skills and a practical
                destination.
              </p>
            </div>
            <Link className="lh-text-link" to="/paths">
              Browse all paths <Icon icon={faArrowRight} />
            </Link>
          </div>
          <div className="lh-path-grid">
            {featuredPaths.map((path) => (
              <article className="lh-path-card" key={path.slug}>
                <div className="lh-path-card-top">
                  <PathTechnologyMarks path={path} size="sm" />
                </div>
                <p className="lh-career">
                  {path.career_goal?.name}
                </p>
                <h3>
                  <Link to={"/paths/" + path.slug}>{path.title}</Link>
                </h3>
                <p className="lh-path-description">{path.description}</p>
                <ul aria-label="Skills in this path">
                  {rootSkills(path).slice(0, 4).map((skill) => (
                    <li key={skill.id}><TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="xs" /> {skill.name}</li>
                  ))}
                </ul>
                <div className="lh-path-card-bottom">
                  <Link
                    to={"/paths/" + path.slug}
                    aria-label={"View " + path.title}
                  >
                    View path <Icon icon={faArrowRight} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
          {!featuredPaths.length && (
            <p>
              More learning paths are on their way.{" "}
              <Link to="/paths">Explore the catalog</Link>.
            </p>
          )}
        </div>
      </section>
      <section
        className="lh-section lh-benefits"
        id="features"
        aria-labelledby="features-heading"
      >
        <div className="lh-shell lh-benefits-layout">
          <div className="lh-benefits-intro">
            <span className="lh-kicker">More than a list of lessons</span>
            <h2 id="features-heading">
              Know what to learn.
              <br />{" "}
              Understand why it matters.
            </h2>
            <p>
              A learning experience that connects your goal to your next action,
              with evidence of progress along the way.
            </p>
            <Link className="lh-text-link" to="/register">
              Start your learning journey{" "}
              <Icon icon={faArrowUpRightFromSquare} />
            </Link>
          </div>
          <div className="lh-benefit-grid">
            {benefits.map((item) => (
              <article
                className="lh-benefit"
                key={item.title}
              >
                <Icon icon={item.icon} />
                <span>{item.label}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section
        className="lh-section lh-journey"
        id="how-it-works"
        aria-labelledby="journey-heading"
      >
        <div className="lh-shell">
          <div className="lh-section-heading">
            <div>
              <span className="lh-kicker">From ambition to action</span>
              <h2 id="journey-heading">
                Your next chapter, one step at a time.
              </h2>
            </div>
            <Link className="lh-text-link" to="/pricing">
              Find your plan <Icon icon={faArrowRight} />
            </Link>
          </div>
          <ol className="lh-journey-grid">
            {journey.map((step, index) => (
              <li key={step.title}>
                <span className="lh-journey-number">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="lh-journey-note">
            <Icon icon={faCheck} />
            <p>One place for your path, your practice and your progress.</p>
            <Link to="/register">
              Create your account <Icon icon={faArrowRight} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
