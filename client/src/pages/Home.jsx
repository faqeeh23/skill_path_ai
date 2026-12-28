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
import { Map, Mouse, Sparkles, ChevronDown, Plus, Compass, ListChecks, PlayCircle, FolderKanban, ArrowRight, CheckCircle2 } from "lucide-react";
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

function LearningJourney() {
  const steps = [
    { icon: Compass, title: "Choose your direction", text: "Explore career paths and pick the role you want to work toward.", link: "/paths", label: "Explore paths" },
    { icon: ListChecks, title: "Find your level", text: "Take a placement assessment so your plan reflects what you already know.", link: "#features", label: "Try an example" },
    { icon: PlayCircle, title: "Learn at your pace", text: "Watch assigned lessons, ask questions, and keep track of your progress.", link: "#tutor", label: "See learning support" },
    { icon: FolderKanban, title: "Put skills to work", text: "Complete checkpoints and submit a project idea for instructor review.", link: "/pricing", label: "View learning plans" },
  ];
  return <section className="home-learning-band" aria-labelledby="how-it-works">
    <div className="wrap contentSection home-journey">
      <div className="home-section-heading"><div><h2 id="how-it-works" tabIndex={-1}>A clearer way to learn.</h2><p>Your path is built around your goal and evidence of your skills, not a fixed playlist.</p></div></div>
      <ol className="home-journey-grid">
        {steps.map(({icon:StepIcon,title,text,link,label},index)=><li key={title}><div className="home-journey-icon"><StepIcon size={23}/><span>0{index+1}</span></div><h3>{title}</h3><p>{text}</p>{link.startsWith("#")?<a className="home-journey-link" href={link}>{label} <ArrowRight size={15}/></a>:<Link className="home-journey-link" to={link}>{label} <ArrowRight size={15}/></Link>}</li>)}
      </ol>
    </div>
  </section>;
}

function RouteLabel() { return <b><Map size={17} aria-hidden="true"/> Your suggested roadmap</b>; }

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
    <section id="features" className="home-demo-section">
      <div className="wrap contentSection">
        <div className="home-section-heading sectionIntro"><div>
          <h2>See personalized learning in action.</h2>
          <p>
            Try a sample placement question. Your answer changes the suggested next lesson.
          </p></div><span className="home-demo-label">Interactive example</span>
        </div>
        <div className="duo home-assessment-demo" ref={ref}>
          <article className="surface stack home-demo-question">
            <div className="between">
              <div><small>Sample assessment</small><b>JavaScript placement</b></div>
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
          <div className="stack home-demo-roadmap">
            <div className="home-demo-roadmap-head"><RouteLabel/><small>Illustrative plan</small></div>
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
            <div aria-live="polite" className="stack home-demo-outcome">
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
  return <section className="home-support-section" id="tutor"><div className="wrap duo contentSection home-support-grid">
    <div className="stack home-support-copy"><h2>Support when you get stuck.</h2>
        <p>Learn with an AI tutor that references lesson videos, and use assessment feedback to practise the concepts you missed.</p>
        <ul className="home-support-list"><li><CheckCircle2 size={18}/> Ask questions while watching a lesson</li><li><CheckCircle2 size={18}/> Jump back to referenced video moments</li><li><CheckCircle2 size={18}/> Practise skills below your target</li></ul>
        <p className="home-support-demo-label">Try a sample quiz topic:</p>
        <div className="actions" role="group" aria-label="Example quiz topic">
          {examples.map(({ topic }, i) => <button type="button" className="option compact" key={topic} aria-pressed={i === selected} onClick={() => setSelected(i)}>{topic}</button>)}</div>
      </div>
      <div className="surface stack home-practice-card" aria-live="polite"><div className="home-practice-head"><span className="home-practice-icon"><Sparkles size={21}/></span><div><b>Personalized feedback</b><small>Illustrative practice example</small></div></div><small>Quiz result</small>
        <h3>{example.result}</h3><p>{example.question}</p>
        <div className="practice-connector"><Icon icon={faArrowDown} /></div>
        <div className="home-practice-recommendation"><small>Recommended practice</small><h3><Icon icon={faBookOpen} /> {example.lesson}</h3><p>{example.why}</p></div>
      </div>
  </div></section>;
}
function Invitation({ user }) {
  const plans = useResource("/api/plans");
  const staff = user && user.role !== "student";
  const trial = !staff && plans.data?.enabled && plans.data.trial_days > 0;
  return <section className="final home-final"><div className="stack">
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
              {['Learn to code. ', 'Build a real app.'].map(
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
      <CareerPaths catalog={catalog} />
      <TechnologyRibbon catalog={catalog} />
      <LearningJourney />
      <Walkthrough paused={paused} />
      <PracticeExample />
      <section className="wrap questions contentSection" id="faq">
        <div className="home-faq-heading"><h2>Frequently asked questions</h2><p>Everything you need to know before choosing a learning path.</p><Link className="home-section-link" to="/pricing">Plans and access <ArrowRight size={17}/></Link></div>
        <div className="home-faq-items">{answers.map(([question, answer]) => <details key={question}>
          <summary>{question}<Plus /></summary><p>{answer}</p>
        </details>)}</div>
      </section>
      <Invitation user={user} />
    </div>
  );
}
