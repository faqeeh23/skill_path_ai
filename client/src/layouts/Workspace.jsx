import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard, Route, BookOpen, FolderCode, ChartNoAxesColumn, PanelLeft,
  Search, ChevronRight, ChevronsUpDown, Ellipsis, House, Settings2, Bell,
  Layers, Compass, User, CreditCard, ClipboardCheck, Users, GraduationCap,
  Presentation, FileVideo, LogOut, ListChecks, LibraryBig, Play, RotateCw,
} from "lucide-react";
import BrandLogo from "../components/ui/BrandLogo";
import { Dialog, PageEntrance } from "../components/ui/WorkspacePrimitives";
import LoadingScreen from "../components/ui/LoadingScreen";
import { useAuth } from "../hooks/useAuth";
import api from "../features/services/api";
import { ThemeToggle } from "../components/ui/SharedUi";
import BillingAccessBanner from "../features/subscription/BillingAccessBanner";
import "../features/subscription/billing.css";
import "../features/admin/admin.css";
import "../features/admin/admin-interface.css";
import "../features/instructor/InstructorWorkspace.css";
import "../features/student/StudentSurfaces.css";
import "../styles/ModernDashboard.css";
import "../styles/CorbelWorkspace.css";

const navigation = {
  student: [
    ["", "Overview"],
    ["path", "My learning path"],
    ["assessment", "Quizzes"],
    ["skills", "Skill profile"],
    ["progress", "My progress"],
    ["explore", "Explore paths"],
    ["projects", "Final project"],
    ["notifications", "Notifications"],
    ["profile", "My profile"],
    ["settings", "Settings"],
    ["billing", "Subscription and billing"],
  ],
  instructor: [
    ["", "Overview"],
    ["lessons", "Lessons"],
    ["resources", "Video processing"],
    ["quizzes", "Assessments"],
    ["projects", "Project reviews"],
    ["students", "Learner progress"],
    ["paths", "Learning paths"],
    ["notifications", "Notifications"],
  ],
  admin: [
    ["", "Overview"],
    ["users", "Users"],
    ["students", "Students"],
    ["instructors", "Instructors"],
    ["curriculum", "Curriculum"],
    ["content", "Lessons"],
    ["assessments", "Assessments"],
    ["placement-assessments", "Placement assessments"],
    ["enrollments", "Enrollments"],
    ["projects", "Projects"],
    ["analytics", "Analytics"],
    ["subscriptions", "Subscriptions"],
    ["notifications", "Notifications"],
  ],
};

const icons = {
  "": LayoutDashboard, path: Route, explore: Compass, skills: Layers,
  progress: ChartNoAxesColumn, assessment: ClipboardCheck, projects: FolderCode,
  notifications: Bell, profile: User, settings: Settings2, billing: CreditCard,
  lessons: BookOpen, resources: FileVideo, quizzes: ClipboardCheck,
  students: GraduationCap, paths: Route, users: Users, instructors: Presentation,
  curriculum: LibraryBig, content: BookOpen, assessments: ClipboardCheck,
  "placement-assessments": ListChecks, enrollments: ListChecks,
  analytics: ChartNoAxesColumn, subscriptions: CreditCard,
};

function SearchPanel({ close, pages }) {
  const [term, setTerm] = useState("");
  const matches = pages.filter(([, title]) => title.toLowerCase().includes(term.trim().toLowerCase()));
  return <Dialog title="Search SkillPath" close={close}>
    <input type="search" aria-label="Search workspace pages" placeholder="Find a workspace page"
      value={term} onChange={event => setTerm(event.target.value)} />
    <div className="searchList">
      {matches.map(([url, title, Icon]) => <Link key={url} to={url} className="row" onClick={close}>
        <Icon size={18} /><span className="grow">{title}</span><small>Page</small>
      </Link>)}
      {!matches.length && <p role="status">No matching pages.</p>}
    </div>
  </Dialog>;
}

function Logo() {
  return <Link className="brand" to="/" aria-label="SkillPath AI home">
    <BrandLogo /><img src="/brand-mark.svg" width="34" height="34" alt="" />
  </Link>;
}

function ContinueLearning() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const request = useRef(null);
  const [status, setStatus] = useState("idle");
  const [unavailable, setUnavailable] = useState(null);
  useEffect(() => () => request.current?.abort(), []);

  async function resume() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setStatus("loading");
    try {
      const { data } = await api.get("/api/student/journey", { signal: controller.signal });
      if (controller.signal.aborted) return;
      const { journey } = data;
      if (journey.resume_href === null) {
        setUnavailable(journey);
        setStatus("idle");
        return;
      }
      const destination = journey.resume_href ?? journey.href;
      const player = document.querySelector(".lesson-player video");
      if (destination.split("?")[0] === pathname && player) {
        player.scrollIntoView({ block: "center" });
        player.focus({ preventScroll: true });
        if (player.paused && !player.ended) void player.play().catch(() => {});
      } else {
        navigate(destination);
      }
      setStatus("idle");
    } catch {
      if (!controller.signal.aborted) setStatus("error");
    } finally {
      request.current = null;
    }
  }

  const label = status === "error" ? "Retry continue learning" : status === "loading" ? "Checking your plan…" : "Continue learning";
  return (<>
    <button type="button" className="btn continueLearning" onClick={resume}
      disabled={status === "loading"} aria-busy={status === "loading"} aria-label={label} title={label}>
      {status === "error" ? <RotateCw size={16} aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
      <span>{label}</span>
    </button>
    {unavailable && <Dialog title="Nothing to resume yet" close={() => setUnavailable(null)}>
      <p>{unavailable.detail}</p>
      <Link className="btn btn-primary" to={unavailable.href} onClick={() => setUnavailable(null)}>
        {unavailable.step === "missing_placement" ? "View quizzes" : unavailable.step === "missing_curriculum" ? "View roadmap" : "View skills"}
      </Link>
    </Dialog>}
  </>);
}

export default function Workspace({ role = "student" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  async function signOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      setSignOutError(true);
      setSigningOut(false);
    }
  }

  const location = useLocation();
  const main = useRef(null);
  const [panel, setPanel] = useState("");
  const [mini, setMini] = useState(() => {
    try { return localStorage.getItem("compactSidebar") !== "false"; }
    catch { return false; }
  });
  const close = () => setPanel("");
  const student = role === "student";
  const base = student ? "/dashboard" : "/" + role;
  const segment = location.pathname.startsWith("/lessons/") ? "lessons"
    : location.pathname.slice(base.length + 1).split("/")[0];
  const focused = student && segment === "assessment" && /^[1-9]\d*$/.test(new URLSearchParams(location.search).get("attempt"));
  const entries = navigation[role];
  const pages = entries.map(([slug, label]) => [base + (slug ? "/" + slug : ""), label, icons[slug]]);
  const core = pages.slice(0, 5);
  const library = pages.slice(5);
  const explore = [["/", "Home", House]];
  const active = student && segment === "lessons" ? "/dashboard/path" : base + (segment ? "/" + segment : "");
  const title = entries.find(([slug]) => slug === segment)?.[1] ?? (segment === "lessons" ? "Lesson" : "Learning workspace");
  const workspace = { student: "Student", instructor: "Instructor", admin: "Administration" }[role];

  function toggleSidebar() {
    setMini(!mini);
    try { localStorage.setItem("compactSidebar", String(!mini)); } catch { /* Session only */ }
  }
  useEffect(() => {
    document.title = title + " | SkillPath AI";
    window.scrollTo({ top: 0, behavior: "instant" });
    main.current?.focus({ preventScroll: true });
  }, [location.pathname, title]);
  useEffect(() => {
    function shortcut(e) {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !document.querySelector('dialog:modal, [role=dialog], [role=alertdialog]') && !e.defaultPrevented && !e.repeat && !focused &&
        !e.target.closest('textarea,input,select,[contenteditable]')
      ) {
        e.preventDefault()
        setPanel('search')
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [focused])
  function links(list) {
    return list.map(([url, label, Icon]) => (
      <Link
        key={url}
        aria-current={active === url ? 'page' : undefined}
        to={url}
        title={label}
        aria-label={label}
        onClick={close}
        className={active === url ? 'active' : ''}
      >
        <Icon size={19} strokeWidth={1.8} />
        <span className="fullName">{label}</span>
        <span className="shortName">{({
          "My learning path": "Path", "Explore paths": "Explore", "My progress": "Progress",
          "Video processing": "Videos", "Project reviews": "Projects"
        })[label] ?? label}</span>
      </Link>
    ))
  }
  return (
    <div className={'shell studentShell corbel-shell ' + role + '-workspace ' + (focused ? 'assessment-focus ' : '') + (student && segment === 'lessons' ? 'lesson-focus ' : '') + (mini ? 'mini' : '')}>
      <a className="skip-link" href="#workspace-main">Skip to content</a>
      <aside className="rail">
        <Logo />
        <nav aria-label={workspace + ' navigation'}>
          <small>{!student ? 'Workspace' : 'Learn'}</small>
          {links(core)}
          {!!library.length && (
            <small>{!student ? 'Management' : 'My workspace'}</small>
          )}
          {links(library)}
          <button
            aria-label="More"
            className={
              'mobileMore ' +
              ([core[3], ...library].some(([url]) => url === active)
                ? 'active'
                : '')
            }
            onClick={() => setPanel('more')}
          >
            <Ellipsis size={19} />
            <span>More</span>
          </button>
        </nav>
        <div className="railEnd">
          {links(explore)}
          <button
            className="account"
            title="Account"
            aria-label="Account"
            onClick={() => setPanel('account')}
          >
            <div className="avatar">{user.name[0]}</div>
            <span className="grow">
              {user.name}
              <small>{workspace}</small>
            </span>
            <ChevronsUpDown size={16} />
          </button>
        </div>
      </aside>
      <div className="mainColumn">
        <header className="appBar between">
          <div className="corbel-brand-row">
            <Logo />
            <button type="button" className="icon corbel-toggle" aria-label="Toggle sidebar"
              aria-expanded={!mini} onClick={toggleSidebar}><PanelLeft size={19} /></button>
          </div>
          <nav className="corbel-top-navigation" aria-label={workspace + " primary navigation"}>
            {core.slice(0, 4).map(([url, label, Icon]) => (
              <Link key={url} to={url} aria-current={active === url ? "page" : undefined}
                aria-label={label} title={label} className={active === url ? "active" : ""} onClick={close}>
                <Icon size={16} strokeWidth={1.8} aria-hidden="true" /><span>{({
                  "My learning path": "Learning path", "Skill profile": "Skills", "Learner progress": "Progress",
                  "Video processing": "Videos", "Project reviews": "Projects"
                })[label] ?? label}</span>
              </Link>
            ))}
            <button type="button" className={pages.slice(4).some(([url]) => url === active) ? "active" : ""}
              onClick={() => setPanel('more')} aria-label="More workspace pages"><Ellipsis size={18} /><span>More</span></button>
          </nav>
          <div className="appCrumb row">
            <button
              className="icon collapseMenu"
              aria-label="Toggle sidebar"
              aria-expanded={!mini}
              onClick={toggleSidebar}
            >
              <PanelLeft size={19} />
            </button>
            <span>{workspace}</span>
            <ChevronRight size={14} />
            <b>{title}</b>
          </div>
          <div className="mobileLogo">
            <Logo />
          </div>
          <div className="row">
            {student && !focused && <ContinueLearning key={location.key} />}
            <button
              className="studentSearch"
              aria-keyshortcuts="/"
              onClick={() => setPanel('search')}
              aria-label="Search SkillPath"
            >
              <Search size={17} />
              <span>Search</span>
              <kbd>/</kbd>
            </button>
            <ThemeToggle />
            <button
              className="mobileUser corbel-account avatar"
              aria-label="Account"
              onClick={() => setPanel('account')}
            >
              {user.name[0]}
            </button>
          </div>
        </header>
        <main ref={main} id="workspace-main" className="appBody sp-content" tabIndex={-1}>
          {student && !focused && segment !== "billing" && <BillingAccessBanner key={location.pathname} compact={segment === "lessons"} />}
          <Suspense fallback={<LoadingScreen />}>
            <PageEntrance key={location.pathname}><Outlet /></PageEntrance>
          </Suspense>
        </main>
      </div>
      {panel === 'account' && <Dialog title={user.name} close={close}>
        <small>{workspace}</small>
        <div className="moreMenu">
          {links(pages.filter(([url]) => /\/(settings|profile|billing|notifications)$/.test(url)))}
          <button className="signOut" disabled={signingOut} onClick={signOut}><LogOut size={19} />{signingOut ? "Signing out…" : "Sign out"}</button>
        </div>
        {signOutError && <p role="alert">Couldn’t sign out. Try again.</p>}
      </Dialog>}
      {panel === 'search' && (
        <SearchPanel pages={[...pages,...explore]} close={close} />
      )}
      {panel === 'more' && (
        <Dialog title="My workspace" close={close}>
          <small>{workspace}</small>
          <div className="moreMenu">
            {links([...core.slice(3), ...library, ...explore])}
            <button onClick={() => setPanel('account')}>
              <Settings2 size={19} />
              Account
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
