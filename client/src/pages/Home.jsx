import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { faArrowRight, faCheck, faArrowDown, faBookOpen } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../components/ui/SharedUi";
import { useAuth } from "../hooks/useAuth";
import { useResource } from "../features/learning/hooks/useResource";
import { getCatalogPaths } from "../features/services/catalogService";
import TechnologyRibbon from "./TechnologyRibbon";
import CareerPaths from "./CareerPaths";
import { motion } from "motion/react";
import useReducedMotion from "../hooks/useReducedMotion";
import { gsap } from "gsap";
import { Map, Mouse, Sparkles, ChevronDown, Plus } from "lucide-react";
import { Scene } from "./Scene";
import { Button } from "../components/ui/WorkspacePrimitives";
import Tech from "../components/ui/SceneTechnology";
import "../styles/ProjectStudio.css";
import "../styles/Marketing.css";

function usePublishedPaths() {
  const [result, setResult] = useState({ paths: [] });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const first = await getCatalogPaths({}, controller.signal);
      const paths = [...first.data];
      for (let page = 2; page <= first.last_page; page++) {
        const next = await getCatalogPaths({ page }, controller.signal);
        paths.push(...next.data);
      }
      if (!controller.signal.aborted) setResult({ paths, loaded: true });
    }
    load().catch(() => { if (!controller.signal.aborted) setResult({ paths: [], error: true }); });
    return () => controller.abort();
  }, [revision]);
  return { ...result, retry: () => setRevision(value => value + 1) };
}

function destination(user) {
  if (!user) return "/register";
  if (user.role === "admin") return "/admin";
  if (user.role === "instructor") return "/instructor";
  return user.email_verified_at ? "/dashboard/onboarding" : "/verify-email";
}

function Walkthrough({ paused }) {
  const [result, setResult] = useState(-1)
  const ref = useRef(null)
  useEffect(() => {
    if (paused) return
    const ctx = gsap.context(() => {
      const line = gsap.timeline({
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 88%',
          end: 'top 38%',
          scrub: 0.65,
        },
      })
      line
        .from('.tracer', { scaleX: 0, transformOrigin: 'left center' })
        .from('.stop', { scale: 0.72, opacity: 0.36, stagger: 0.13 }, 0)
    }, ref)
    return () => ctx.revert()
  }, [paused])
  return (
    <section id="features" className="band">
      <div className="wrap contentSection">
        <div className="sectionIntro">
          <h2 id="how-it-works" tabIndex={-1}>Your results shape the next lesson.</h2>
          <p>
            Try a sample placement question. Your answer decides where you start.
          </p>
        </div>
        <div className="duo" ref={ref}>
          <article className="surface stack">
            <div className="between">
              <b>JavaScript placement</b>
              <Tech name="JavaScript" />
            </div>
            <pre><code>{"const scores = [2, 4];\nconsole.log(scores.map(n => n * 2));"}</code></pre>
            <p>What appears in the console?</p>
            <div className="actions">
              {['[2, 4]', '[4, 8]', '[6]'].map((a, i) => (
                <button
                  key={a}
                  aria-pressed={result === i}
                  onClick={() => setResult(i)}
                  className="option compact"
                >
                  {a}
                </button>
              ))}
            </div>
          </article>
          <div className="stack">
            <div className="stops">
              <div className="tracer" />
              {['Git', 'HTML', 'CSS', 'JavaScript', 'React'].map((s, i) => (
                <div key={s} className="stop">
                  <motion.div
                    animate={{
                      scale: !paused && (
                        (result === 1 && i === 4) || (result !== 1 && i === 3))
                          ? 1.18
                          : 1,
                    }}
                    className={
                      i < 3 || (result === 1 && i === 3)
                        ? 'done'
                        : i === 3 || result === 1
                          ? 'now'
                          : ''
                    }
                  >
                    <Tech name={s} />
                  </motion.div>
                  <small>{s}</small>
                </div>
              ))}
            </div>
            <div aria-live="polite" className="stack">
              <h3>
                {result === -1
                  ? 'Find your starting point'
                  : result === 1
                    ? 'Up next, React'
                    : 'Practice JavaScript arrays'}
              </h3>
              <p>
                {result === -1
                  ? 'Already know Git, HTML and CSS? Your plan gives you credit for those skills.'
                  : result === 1
                    ? 'Correct. Both scores double, so you can skip this lesson and start React components.'
                    : 'map runs once for each score. The next lesson will show how it creates a new array.'}
              </p>
              {result !== -1 && (
                <button className="link" onClick={() => setResult(-1)}>
                  Try again
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
const examples = [
  { topic: "CSS layout", question: "The gallery overflows on a narrow screen.", result: "Grid sizing needs practice", lesson: "Responsive layout with CSS Grid", why: "Practice sizing columns to their container so the gallery fits a phone." },
  { topic: "Keyboard controls", question: "The filter works with a mouse but skips keyboard input.", result: "Control semantics need practice", lesson: "Build an accessible gallery filter", why: "Use a native button so a visitor can activate the filter with Enter or Space." },
];
function PracticeExample() {
  const [selected, setSelected] = useState(0);
  const example = examples[selected];
  return <section className="wrap duo contentSection" id="tutor">
    <div className="stack"><h2>Ask about the code in front of you.</h2>
        <p>Choose a quiz topic to see how a missed question leads to a specific practice task.</p>
        <div className="actions" role="group" aria-label="Example quiz topic">
          {examples.map(({ topic }, i) => <button type="button" className="option compact" key={topic} aria-pressed={i === selected} onClick={() => setSelected(i)}>{topic}</button>)}</div>
      </div>
      <div className="surface stack elevated" aria-live="polite"><div className="row"><span className="orb" aria-hidden="true" /> <b>Practice example</b></div><small>Quiz result</small>
        <h3>{example.result}</h3><p>{example.question}</p>
        <div className="practice-connector"><Icon icon={faArrowDown} /></div>
        <small>Recommended practice</small><h3><Icon icon={faBookOpen} /> {example.lesson}</h3><p>{example.why}</p>
      </div>
  </section>;
}
function Invitation({ user }) {
  const plans = useResource("/api/plans");
  const staff = user && user.role !== "student";
  const trial = !staff && plans.data?.enabled && plans.data.trial_days > 0;
  return <section className="final stack"><div className="stack">
    <h2>{staff ? "Return to your workspace." : trial ? `Explore for ${plans.data.trial_days} days.` : "Start your learning path."}</h2>
    <p>{staff ? "Open your teaching or administration tools." : trial ? "Verify your email, then choose your plan. The free trial requires no card." : "Choose a career goal and find your starting point."}</p>
    {trial && <small><Icon icon={faCheck} /> {plans.data.trial_lessons} lesson previews · {plans.data.trial_tutor_limit} tutor questions per day</small>}
    </div><div className="actions"><Button to={trial && user ? "/dashboard/billing" : destination(user)}>
      {staff ? "Open workspace" : trial ? (user ? "Check trial access" : "Start free trial") : user ? "Open your path" : "Create an account"} <Icon icon={faArrowRight} /></Button>
      {!staff && <Link className="invite-plans" to="/pricing">View plan details</Link>}</div></section>;
}

const answers = [
  ["How do I start?", "Create an account, verify your email, choose a plan and confirm your first career path."],
  ["Can I assess my skills?", "Open Assessments in your dashboard to see placement questions available for your path."],
  ["How does the AI tutor help?", "Open a lesson to ask the tutor about its content and follow its references back to the video."],
  ["Where is my progress?", "Your dashboard contains your paths, skill evidence, lessons and projects."],
];

export default function Home() {
  const { user } = useAuth();
  const catalog = usePublishedPaths();
  const reduced = useReducedMotion();
  const [stopped, setPaused] = useState(false);
  const paused = reduced || stopped;
  const start = destination(user);
  const cta = user && user.role !== "student" ? "Open workspace" : "Start your path";
  return (
    <div className="marketing" data-paused={paused}>
      <div className={paused ? "sky paused" : "sky"} id="home">
        <div className="wrap hero">
          <div className="headline">
            <div className="eyebrow">
              <Sparkles size={16} />
              AI-powered learning
            </div>
            <h1>
              {['Learn to code.', 'Build a', 'real app.'].map(
                (line, i) => (
                  <motion.span
                    initial={paused ? false : { opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.62,
                      delay: 0.08 * i,
                      ease: [0.2, 0.7, 0.2, 1],
                    }}
                    key={line}
                  >
                    {line}
                  </motion.span>
                ),
              )}
            </h1>
            <p>
              Choose a career path and build a project step by step. SkillPath AI uses your quiz results to suggest what to practise next.
            </p>
            <div className="actions">
              <Button to={start}>{cta}</Button>
              <Button to="/paths" secondary>
                <Map size={19} />
                Explore paths
              </Button>
            </div>
          </div>
          <Scene paused={paused} reduced={reduced} onPause={() => setPaused(value => !value)} destination={start} cta={cta} />
        </div>
        <button
          className="scrollDown"
          aria-label="Scroll to career paths"
          onClick={() => document.getElementById('paths').scrollIntoView()}
        >
          <Mouse size={19} />
          <ChevronDown size={15} />
        </button>
      </div>
      <TechnologyRibbon />
      <CareerPaths catalog={catalog} paused={paused} />
      <Walkthrough paused={paused} />
      <PracticeExample />
      <section className="wrap questions contentSection" id="faq">
        <h2>Common questions</h2>
        <div>{answers.map(([question, answer]) => <details key={question}>
          <summary>{question}<Plus /></summary><p>{answer}</p>
        </details>)}</div>
      </section>
      <Invitation user={user} />
    </div>
  );
}
