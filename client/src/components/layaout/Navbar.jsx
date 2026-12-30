import { useLanguage } from "../../hooks/useLanguage";
import LanguageToggle from "../ui/LanguageToggle";
import BrandLogo from "../ui/BrandLogo";
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBars,
  faXmark,
  faMoon,
  faSun,
  faMagnifyingGlass,
  faChevronDown,
  faArrowRight,
  faBullseye,
  faRoute,
  faGaugeHigh,
  faRobot,
  faListCheck,
  faSliders,
  faChartLine,
  faBookOpen,
  faCircleQuestion,
  faLifeRing,
} from "@fortawesome/free-solid-svg-icons";
import { useTheme } from "../../hooks/useTheme";
import { useAuth } from "../../hooks/useAuth";
import "../../styles/Navbar.css";

const englishGroups = [
  {
    id: "explore",
    title: "Explore",
    label: "Build your next skill",
    description: "A clear direction. A path that fits you.",
    items: [
      [
        "Career Goals",
        "Find the skills for the role you want.",
        "/#goal-input",
        faBullseye,
      ],
      [
        "Learning Paths",
        "Explore structured journeys in technology.",
        "/paths",
        faRoute,
      ],
      [
        "Skill Assessments",
        "Discover where to start and what to practice.",
        "/#features",
        faGaugeHigh,
      ],
      [
        "AI Tutor",
        "See guided support for your learning.",
        "/#tutor",
        faRobot,
      ],
    ],
  },
  {
    id: "why",
    title: "Why SkillPath AI",
    label: "Learning with direction",
    description: "From your first step to practical progress.",
    items: [
      [
        "How It Works",
        "Choose a goal, assess your skills, start learning.",
        "/#how-it-works",
        faListCheck,
      ],
      [
        "Adaptive Learning",
        "Discover learning that responds to your needs.",
        "/#features",
        faSliders,
      ],
      [
        "Skill Tracking",
        "Understand your progress and your next step.",
        "/#features",
        faChartLine,
      ],
    ],
  },
  {
    id: "resources",
    title: "Resources",
    label: "Support your learning",
    description: "Find your way forward.",
    items: [
      [
        "Learning Resources",
        "Browse the available learning paths.",
        "/paths",
        faBookOpen,
      ],
      ["FAQ", "Answers to common questions.", "faq", faCircleQuestion],
      ["Help", "Guidance for getting started.", "help", faLifeRing],
    ],
  },
];
const arabicItems = {
  explore: [
    ["الأهداف المهنية", "اكتشف المهارات اللازمة للوظيفة التي تطمح إليها."],
    ["المسارات التعليمية", "تصفّح مسارات منظّمة في مجالات التقنية."],
    ["تقييم المهارات", "حدّد من أين تبدأ وما تحتاج إلى مراجعته."],
    ["المدرّس الذكي", "تعرّف إلى وسائل المساعدة أثناء التعلّم."],
  ],
  why: [
    ["كيف تعمل المنصة؟", "اختر هدفًا وقيّم مهاراتك وابدأ التعلّم."],
    ["التعلّم التكيّفي", "تعرّف إلى كيفية تكيّف الدروس مع احتياجاتك."],
    ["متابعة المهارات", "راجع تقدّمك وخطوتك التالية."],
  ],
  resources: [
    ["موارد التعلّم", "تصفّح المسارات المتاحة."],
    ["الأسئلة الشائعة", "إجابات عن الأسئلة المتكررة."],
    ["المساعدة", "إرشادات للبدء."],
  ],
};
const answers = {
  faq: "How do I start? Choose a career goal on the home page or browse Learning Paths.\n\nCan I assess my skills? Sign in and use Skill Assessments in your dashboard.\n\nWhere is my progress? Your dashboard contains your paths, skill evidence and projects.",
  help: "Start with Explore → Learning Paths to choose a curriculum. Create an account or sign in to access your dashboard.\n\nContinue lessons, take assessments and review projects from your dashboard. You can change appearance with the theme button.\n\nFor account access, choose Sign in → Forgot password.",
};
const Icon = ({ icon, ...props }) => (
  <FontAwesomeIcon icon={icon} aria-hidden="true" {...props} />
);
function SearchForm({ id, onSubmit }) {
  const { t } = useLanguage();
  return <form className="sn-search-form" onSubmit={onSubmit}>
    <label htmlFor={id}>{t("Search learning paths", "ابحث عن مسار تعليمي")}</label>
    <div className="sn-search-field">
      <input id={id} name="q" type="search" maxLength={160} placeholder={t("Try React, Laravel or Python…", "جرّب React أو Laravel أو Python…")} />
      <button className="sn-cta" type="submit">{t("Search", "بحث")}</button>
    </div>
  </form>;
}

function Modal({ mode, title, label, open, onOpenChange, trigger, children, onCloseAutoFocus }) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
    <Dialog.Portal>
      <Dialog.Overlay className="sp-modal-overlay" />
      <Dialog.Content className={mode === "drawer" ? "sn-drawer sp-nav-dialog" : "sn-search-dialog sp-nav-dialog"}
        aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        <div className={mode === "drawer" ? "sn-drawer-body" : "sn-search-content"}>
          <div className="sn-drawer-top">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="sn-close" aria-label={label}><Icon icon={faXmark} /></Dialog.Close>
          </div>
          {children}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function ItemText({ item: [title, description, , icon] }) {
  return <><Icon icon={icon} /><span><strong>{title}</strong><small>{description}</small></span></>;
}

export default function Navbar() {
  const { t } = useLanguage();
  const groups = t(englishGroups, englishGroups.map((group, i) => ({
    ...group, title: ["استكشف", "لماذا SkillPath AI؟", "الموارد"][i],
    items: group.items.map(([, , href, icon], index) => [
      ...arabicItems[group.id][index], href, icon,
    ]),
  })));
  const [scrolled, setScrolled] = useState(false);
  const [section, setSection] = useState("");
  const [surface, setSurface] = useState(null);
  const [desktopGroup, setDesktopGroup] = useState(null);
  const [mobileGroup, setMobileGroup] = useState(null);
  const helpReturn = useRef(null);
  const mobileTrigger = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const { user } = useAuth();
  const dashboard = { admin: "/admin", student: "/dashboard", instructor: "/instructor" }[user?.role];

  useEffect(() => {
    function update() {
      setScrolled(window.scrollY > 40);
      const current = ["paths", "features", "tutor", "faq"]
        .filter(id => document.getElementById(id)?.getBoundingClientRect().top < innerHeight * 0.45).at(-1);
      setSection(current === "paths" ? "explore" : current === "faq" ? "resources" : current ? "why" : "");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [location.pathname]);

  function closeNavigation() {
    setDesktopGroup(null);
    setMobileGroup(null);
    setSurface(null);
  }

  useEffect(() => {
    let observer;
    function visitAnchor() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target) return false;
      target.scrollIntoView({ block: "start", behavior: "instant" });
      if (target.matches("input,button,a,[tabindex]")) target.focus({ preventScroll: true });
      return true;
    }

    const frame = requestAnimationFrame(() => {
      closeNavigation();
      if (!location.hash) { window.scrollTo({ top: 0, behavior: "instant" }); return; }
      if (visitAnchor()) return;
      const main = document.getElementById("main-content");
      if (!main) return;
      observer = new MutationObserver(() => { if (visitAnchor()) observer.disconnect(); });
      observer.observe(main, { childList: true, subtree: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [location.key, location.hash]);

  useEffect(() => {
    const media = matchMedia("(min-width: 1081px)");
    function resize() {
      setDesktopGroup(null);
      if (media.matches) {
        setMobileGroup(null);
        setSurface((current) => current === "mobile" ? null : current);
      }
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  function openHelp(kind, trigger) {
    helpReturn.current = trigger;
    closeNavigation();
    requestAnimationFrame(() => setSurface(kind));
  }

  function search(event) {
    event.preventDefault();
    const q = new FormData(event.currentTarget).get("q").trim();
    closeNavigation();
    navigate(q ? `/paths?q=${encodeURIComponent(q)}` : "/paths");
  }

  function appearance() {
    return <button type="button" className="sn-icon-button"
      aria-label={t(`Switch to ${theme === "light" ? "dark" : "light"} mode`, theme === "light" ? "استخدم المظهر الداكن" : "استخدم المظهر الفاتح")} onClick={toggle}>
      <Icon icon={theme === "light" ? faMoon : faSun} />
    </button>;
  }

  function accountLinks() {
    return dashboard ? <Link className="sn-signin" to={dashboard} onClick={closeNavigation}>{t("My dashboard", "لوحتي")}</Link> :
      <><Link className="sn-signin" to="/login" onClick={closeNavigation}>{t("Sign in", "تسجيل الدخول")}</Link>
        <Link className="sn-direct sn-start-link" to="/register" onClick={closeNavigation}>{t("Get started", "ابدأ الآن")} <Icon icon={faArrowRight} /></Link></>;
  }

  return (
    <header className="site-header sn-header" data-scrolled={scrolled}>
      <nav className="sn-bar" aria-label={t("Main navigation", "التنقل الرئيسي")}>
        <Link className="sn-brand" to="/" onClick={closeNavigation} aria-label={t("SkillPath AI home", "الصفحة الرئيسية لمنصة SkillPath AI")}><BrandLogo /></Link>
        <div className="sn-desktop">
          <div className="sn-links">
            {groups.map((group) => (
              <Dropdown.Root key={group.id} modal={false} open={desktopGroup === group.id}
                onOpenChange={(open) => setDesktopGroup(open ? group.id : null)}>
                <Dropdown.Trigger id={`nav-trigger-${group.id}`} className="sn-trigger" data-picked={location.pathname === "/" ? section === group.id : location.pathname.startsWith("/paths") && group.id === "explore"}>{group.title}<Icon icon={faChevronDown} /></Dropdown.Trigger>
                <Dropdown.Portal>
                  <Dropdown.Content className="sn-radix-menu" align="start" sideOffset={10} collisionPadding={16} loop>
                    {group.items.map((item) => item[2].startsWith("/") ? (
                      <Dropdown.Item asChild className="sn-radix-item" key={item[0]}>
                        <Link to={item[2]}><ItemText item={item} /></Link>
                      </Dropdown.Item>
                    ) : <Dropdown.Item className="sn-radix-item" key={item[0]}
                      onSelect={() => openHelp(item[2], document.getElementById(`nav-trigger-${group.id}`))}>
                      <ItemText item={item} />
                    </Dropdown.Item>)}
                  </Dropdown.Content>
                </Dropdown.Portal>
              </Dropdown.Root>
            ))}
            <NavLink className="sn-direct" to="/pricing">{t("Pricing", "الأسعار")}</NavLink>
          </div>
          <div className="sn-actions">
            <Modal open={surface === "search"} onOpenChange={(open) => setSurface(open ? "search" : null)}
              title={t("What do you want to learn?", "ماذا تريد أن تتعلّم؟")} label={t("Close search", "إغلاق البحث")}
              trigger={<button className="sn-icon-button" aria-label={t("Search learning paths", "ابحث عن مسار تعليمي")}><Icon icon={faMagnifyingGlass} /></button>}>
              <SearchForm id="sn-query" onSubmit={search} />
            </Modal>
            <LanguageToggle />
            {appearance()}
            {accountLinks()}
          </div>
        </div>
        <div className="sn-mobile-tools">
          <LanguageToggle />
          {appearance()}
          <Link to={dashboard ?? "/register"} className="sn-direct sn-start-link">{dashboard ? t("Dashboard", "لوحتي") : t("Get started", "ابدأ الآن")}</Link>
          <Modal mode="drawer" open={surface === "mobile"} onOpenChange={(open) => { setSurface(open ? "mobile" : null); setMobileGroup(null); }}
            title={t("Explore SkillPath AI", "استكشف SkillPath AI")} label={t("Close navigation", "إغلاق القائمة")}
            trigger={<button ref={mobileTrigger} className="sn-icon-button" aria-label={t("Open navigation", "فتح القائمة")}><Icon icon={faBars} /></button>}>
            <SearchForm id="sn-mobile-query" onSubmit={search} />
            <nav aria-label={t("Mobile navigation", "التنقّل على الهاتف")}>
              {groups.map((group) => <section className="sn-mobile-group" key={group.id}>
                <button type="button" className="sn-mobile-trigger" aria-expanded={mobileGroup === group.id} aria-controls={`mobile-${group.id}`}
                  onClick={() => setMobileGroup(mobileGroup === group.id ? null : group.id)}>
                  {group.title}<Icon icon={faChevronDown} />
                </button>
                <div id={`mobile-${group.id}`} hidden={mobileGroup !== group.id}>
                  {group.items.map((item) => item[2].startsWith("/") ? (
                    <Link className="sn-radix-item" key={item[0]} to={item[2]} onClick={closeNavigation}><ItemText item={item} /></Link>
                  ) : <button className="sn-radix-item" key={item[0]} type="button" onClick={() => openHelp(item[2], mobileTrigger.current)}>
                    <ItemText item={item} />
                  </button>)}
                </div>
              </section>)}
              <NavLink className="sn-mobile-pricing" to="/pricing" onClick={closeNavigation}>{t("Pricing", "الأسعار")}</NavLink>
            </nav>
            <div className="sn-mobile-auth">{accountLinks()}</div>
          </Modal>
        </div>
      </nav>
      <Modal open={surface === "help" || surface === "faq"} onOpenChange={() => setSurface(null)}
        title={surface === "faq" ? t("Frequently asked questions", "الأسئلة الشائعة") : t("Help with SkillPath AI", "المساعدة")} label={t("Close help", "إغلاق المساعدة")}
        onCloseAutoFocus={(event) => { event.preventDefault(); helpReturn.current?.focus(); }}>
        <p className="sn-help-text">{t(answers[surface], surface === "faq" ? "اختر مسارًا من دليل المسارات. افتح الاختبارات لتقييم مهاراتك، وتابع تقدّمك ومشاريعك من لوحتك." : "أنشئ حسابًا أو سجّل الدخول لاختيار مسارك. لاستعادة حسابك اختر «نسيت كلمة المرور؟» في صفحة الدخول.")}</p>
      </Modal>
    </header>
  );
}
