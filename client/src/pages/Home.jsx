import { useLanguage } from "../hooks/useLanguage";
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
  const { t } = useLanguage();
  const steps = [
    { icon: Compass, title: t("Choose your direction", "حدّد وجهتك"), text: t("Explore career paths and pick the role you want to work toward.", "استكشف المسارات المهنية واختر الوظيفة التي تطمح إليها."), link: "/paths", label: t("Explore paths", "استكشف المسارات") },
    { icon: ListChecks, title: t("Find your level", "حدّد مستواك"), text: t("Take a placement assessment so your plan reflects what you already know.", "أكمل اختبار تحديد المستوى لتراعي خطتك ما تعرفه بالفعل."), link: "#features", label: t("Try an example", "جرّب مثالًا") },
    { icon: PlayCircle, title: t("Learn at your pace", "تعلّم بالسرعة التي تناسبك"), text: t("Watch assigned lessons, ask questions, and keep track of your progress.", "شاهد دروسك واطرح أسئلتك وتابع تقدّمك."), link: "#tutor", label: t("See learning support", "اكتشف وسائل المساعدة") },
    { icon: FolderKanban, title: t("Put skills to work", "طبّق مهاراتك"), text: t("Complete checkpoints and submit a project idea for instructor review.", "أكمل التقييمات وقدّم فكرة مشروع ليراجعها المدرّس."), link: "/pricing", label: t("View learning plans", "عرض خطط التعلّم") },
  ];
  return <section className="home-learning-band" aria-labelledby="how-it-works">
    <div className="wrap contentSection home-journey">
      <div className="home-section-heading"><div><h2 id="how-it-works" tabIndex={-1}>{t("A clearer way to learn.", "طريق أوضح للتعلّم")}</h2><p>{t("Your path is built around your goal and evidence of your skills, not a fixed playlist.", "يتغيّر مسارك وفق هدفك وما أتقنته من مهارات.")}</p></div></div>
      <ol className="home-journey-grid">
        {steps.map(({icon:StepIcon,title,text,link,label},index)=><li key={title}><div className="home-journey-icon"><StepIcon size={23}/><span>0{index+1}</span></div><h3>{title}</h3><p>{text}</p>{link.startsWith("#")?<a className="home-journey-link" href={link}>{label} <ArrowRight size={15}/></a>:<Link className="home-journey-link" to={link}>{label} <ArrowRight size={15}/></Link>}</li>)}
      </ol>
    </div>
  </section>;
}

function RouteLabel() { const { t } = useLanguage(); return <b><Map size={17} aria-hidden="true"/> {t("Your suggested roadmap","مسارك المقترح")}</b>; }

function Walkthrough({ paused }) {
  const { t } = useLanguage();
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
          <h2>{t("See personalized learning in action.", "كيف يتكيّف التعلّم مع مستواك؟")}</h2>
          <p>
            {t("Try a sample placement question. Your answer changes the suggested next lesson.", "جرّب سؤالًا لتحديد المستوى. يتغيّر الدرس المقترح بحسب إجابتك.")}
          </p></div><span className="home-demo-label">{t("Interactive example", "مثال تفاعلي")}</span>
        </div>
        <div className="duo home-assessment-demo" ref={ref}>
          <article className="surface stack home-demo-question">
            <div className="between">
              <div><small>{t("Sample assessment", "نموذج اختبار")}</small><b>{t("JavaScript placement", "تحديد مستوى JavaScript")}</b></div>
              <Tech name="JavaScript" />
            </div>
            <pre><code>{"const scores = [2, 4];\nconsole.log(scores.map(n => n * 2));"}</code></pre>
            <p>{t("What appears in the console?", "ماذا يظهر في وحدة التحكم؟")}</p>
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
            <div className="home-demo-roadmap-head"><RouteLabel/><small>{t("Illustrative plan", "خطة توضيحية")}</small></div>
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
                  ? t("Find your starting point", "حدّد نقطة البداية")
                  : result === 1
                    ? t("Up next, React", "التالي، React")
                    : t("Practice JavaScript arrays", "تدرّب على مصفوفات JavaScript")}
              </h3>
              <p>
                {result === -1
                  ? t("Already know Git, HTML and CSS? Your plan gives you credit for those skills.", "هل تعرف Git وHTML وCSS؟ تأخذ خطتك هذه المهارات في الحسبان.")
                  : result === 1
                    ? t("Correct. Both scores double, so you can skip this lesson and start React components.", "صحيح. تتضاعف القيمتان، ويمكنك الانتقال إلى مكوّنات React.")
                    : t("map runs once for each score. The next lesson will show how it creates a new array.", "تعمل map مرة لكل قيمة. سترى كيف تنشئ مصفوفة جديدة.")}
              </p>
              {result !== -1 && (
                <button className="link" onClick={() => setResult(-1)}>
                  {t("Try again", "حاول مجددًا")}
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
  const { t } = useLanguage();
  const [selected, setSelected] = useState(0);
  const topics = t(examples, [
    { topic: "تنسيق CSS", question: "المعرض يتجاوز حدود الشاشة الصغيرة.", result: "تدرّب على أبعاد الشبكة", lesson: "تصميم متجاوب باستخدام CSS Grid", why: "اضبط عرض الأعمدة ليتناسب المعرض مع شاشة الهاتف." },
    { topic: "لوحة المفاتيح", question: "يعمل المرشّح بالفأرة فقط.", result: "راجع عناصر التحكم", lesson: "أنشئ مرشّحًا يسهل استخدامه", why: "استخدم زرًا أصليًا ليتفاعل مع مفتاح الإدخال أو المسافة." },
  ]);
  const example = topics[selected];
  return <section className="home-support-section" id="tutor"><div className="wrap duo contentSection home-support-grid">
    <div className="stack home-support-copy"><h2>{t("Support when you get stuck.", "مساعدة عندما تحتاج إليها")}</h2>
        <p>{t("Learn with an AI tutor that references lesson videos, and use assessment feedback to practise the concepts you missed.", "اسأل المدرّس الذكي ليُرشدك إلى مواضع الشرح في الفيديو. استخدم ملاحظات الاختبار لمراجعة المفاهيم التي فاتتك.")}</p>
        <ul className="home-support-list"><li><CheckCircle2 size={18}/> {t("Ask questions while watching a lesson", "اسأل أثناء مشاهدة الدرس")}</li><li><CheckCircle2 size={18}/> {t("Jump back to referenced video moments", "انتقل مباشرةً إلى موضع الشرح")}</li><li><CheckCircle2 size={18}/> {t("Practise skills below your target", "تدرّب على المهارات التي لم تتقنها")}</li></ul>
        <p className="home-support-demo-label">{t("Try a sample quiz topic:", "اختر موضوعًا للتجربة")}</p>
        <div className="actions" role="group" aria-label={t("Example quiz topic", "موضوع الاختبار التجريبي")}>
          {topics.map(({ topic }, i) => <button type="button" className="option compact" key={topic} aria-pressed={i === selected} onClick={() => setSelected(i)}>{topic}</button>)}</div>
      </div>
      <div className="surface stack home-practice-card" aria-live="polite"><div className="home-practice-head"><span className="home-practice-icon"><Sparkles size={21}/></span><div><b>{t("Personalized feedback", "ملاحظات مخصّصة")}</b><small>{t("Illustrative practice example", "مثال تدريبي")}</small></div></div><small>{t("Quiz result", "نتيجة الاختبار")}</small>
        <h3>{example.result}</h3><p>{example.question}</p>
        <div className="practice-connector"><Icon icon={faArrowDown} /></div>
        <div className="home-practice-recommendation"><small>{t("Recommended practice", "تدريب مقترح")}</small><h3><Icon icon={faBookOpen} /> {example.lesson}</h3><p>{example.why}</p></div>
      </div>
  </div></section>;
}
function Invitation({ user }) {
  const { t } = useLanguage();
  const plans = useResource("/api/plans");
  const staff = user && user.role !== "student";
  const trial = !staff && plans.data?.enabled && plans.data.trial_days > 0;
  return <section className="final home-final"><div className="stack">
    <h2>{staff ? t("Return to your workspace.", "عُد إلى مساحة عملك.") : trial ? `Explore for ${plans.data.trial_days} days.` : t("Start your learning path.", "ابدأ مسارك التعليمي.")}</h2>
    <p>{staff ? "Open your teaching or administration tools." : trial ? "Verify your email, then choose your plan. The free trial requires no card." : t("Choose a career goal and find your starting point.", "اختر هدفًا مهنيًا وحدّد نقطة انطلاقك.")}</p>
    {trial && <small><Icon icon={faCheck} /> {plans.data.trial_lessons} lesson previews · {plans.data.trial_tutor_limit} tutor questions per day</small>}
    </div><div className="actions"><Button to={trial && user ? "/dashboard/billing" : destination(user)}>
      {staff ? t("Open workspace", "افتح مساحة العمل") : trial ? (user ? "Check trial access" : "Start free trial") : user ? t("Open your path", "افتح مسارك") : t("Create an account", "أنشئ حسابًا")} <Icon icon={faArrowRight} /></Button>
      {!staff && <Link className="invite-plans" to="/pricing">{t("View plan details", "عرض تفاصيل الخطط")}</Link>}</div></section>;
}

const answers = [
  ["How do I start?", "Create an account, verify your email, choose a plan and confirm your first career path."],
  ["Can I assess my skills?", "Open Assessments in your dashboard to see placement questions available for your path."],
  ["How does the AI tutor help?", "Open a lesson to ask the tutor about its content and follow its references back to the video."],
  ["Where is my progress?", "Your dashboard contains your paths, skill evidence, lessons and projects."],
];

export default function Home() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const catalog = usePublishedPaths();
  const reduced = useReducedMotion();
  const [stopped, setPaused] = useState(false);
  const paused = reduced || stopped;
  const start = destination(user);
  const cta = user && user.role !== "student" ? t("Open workspace", "افتح مساحة العمل") : t("Start your path", "ابدأ مسارك");
  return (
    <div className="marketing" data-paused={paused}>
      <div className={paused ? "sky paused" : "sky"} id="home">
        <div className="wrap hero">
          <div className="headline">
            <div className="eyebrow">
              <Sparkles size={16} />
              {t("AI-powered learning", "تعلّم بمساعدة الذكاء الاصطناعي")}
            </div>
            <h1>
              {[t("Learn to code. ", "تعلّم البرمجة. "), t("Build a real app.", "وابنِ تطبيقًا حقيقيًا.")].map(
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
              {t("Choose a career path and build a project step by step. SkillPath AI uses your quiz results to suggest what to practise next.", "اختر مسارًا مهنيًا وابنِ مشروعك خطوة بخطوة. تقترح عليك المنصة ما تتدرّب عليه لاحقًا بناءً على نتائج اختباراتك.")}
            </p>
            <div className="actions">
              <Button to={start}>{cta}</Button>
              <Button to="/paths" secondary>
                <Map size={19} />
                {t("Explore paths", "استكشف المسارات")}
              </Button>
            </div>
          </div>
          <Scene paused={paused} reduced={reduced} onPause={() => setPaused(value => !value)} destination={start} cta={cta} />
        </div>
        <button
          className="scrollDown"
          aria-label={t("Scroll to career paths", "انتقل إلى المسارات المهنية")}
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
        <div className="home-faq-heading"><h2>{t("Frequently asked questions", "الأسئلة الشائعة")}</h2><p>{t("Everything you need to know before choosing a learning path.", "ما تحتاج إلى معرفته قبل اختيار مسارك.")}</p><Link className="home-section-link" to="/pricing">{t("Plans and access", "الخطط والاشتراك")} <ArrowRight size={17}/></Link></div>
        <div className="home-faq-items">{t(answers, [
          ["كيف أبدأ؟", "أنشئ حسابًا وأكّد بريدك الإلكتروني ثم اختر مسارك المهني."],
          ["هل يمكنني تقييم مهاراتي؟", "افتح الاختبارات في لوحتك للاطّلاع على أسئلة تحديد المستوى المتاحة."],
          ["كيف يساعدني المدرّس الذكي؟", "افتح درسًا واسأل عن محتواه ثم اتبع الإشارات لمراجعة الفيديو."],
          ["أين أجد تقدّمي؟", "تعرض لوحتك المسار والمهارات والدروس والمشاريع."],
        ]).map(([question, answer]) => <details key={question}>
          <summary>{question}<Plus /></summary><p>{answer}</p>
        </details>)}</div>
      </section>
      <Invitation user={user} />
    </div>
  );
}
