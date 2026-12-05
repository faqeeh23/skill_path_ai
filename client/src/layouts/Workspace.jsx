import BrandLogo from "../components/ui/BrandLogo";
import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import LoadingScreen from "../components/ui/LoadingScreen";
import {
  faArrowRightFromBracket,
  faBars,
  faBell,
  faBookOpen,
  faChartLine,
  faCompass,
  faHouse,
  faRoute,
  faSliders,
  faUser,
  faChalkboardUser,
  faClipboardCheck,
  faCreditCard,
  faFolderOpen,
  faGraduationCap,
  faListCheck,
  faUsers,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../hooks/useAuth";
import { Icon, ThemeToggle } from "../components/ui/SharedUi";
import BillingAccessBanner from "../features/subscription/BillingAccessBanner";
import "../features/subscription/billing.css";
import "../features/admin/admin.css";
import "../features/admin/admin-interface.css";
import "../features/instructor/InstructorWorkspace.css";

const navigation = {
  student: [
    ["", "Overview"],
    ["path", "My learning paths"],
    ["explore", "Explore paths"],
    ["skills", "Skill profile"],
    ["progress", "My progress"],
    ["assessment", "Assessments"],
    ["projects", "Final project"],
    ["notifications", "Notifications"],
    ["profile", "My profile"],
    ["settings", "Settings"],
    ["billing", "Subscription and billing"],
  ],
  instructor: [
    ["", "Overview", faHouse],
    ["lessons", "Lessons", faBookOpen],
    ["resources", "Video processing", faFolderOpen],
    ["quizzes", "Assessments", faClipboardCheck],
    ["projects", "Project reviews", faListCheck],
    ["students", "Learner progress", faUsers],
    ["paths", "Learning paths", faRoute],
    ["notifications", "Notifications", faBell],
  ],
};

const adminSections = [
  { items: [["", "Overview", faHouse]] },
  {
    label: "People",
    items: [
      ["users", "Users", faUsers],
      ["students", "Students", faGraduationCap],
      ["instructors", "Instructors", faChalkboardUser],
    ],
  },
  {
    label: "Learning",
    items: [
      ["curriculum", "Curriculum", faRoute],
      ["content", "Lessons", faBookOpen],
      ["assessments", "Assessments", faClipboardCheck],
      ["placement-assessments", "Placement assessments", faClipboardCheck],
    ],
  },
  {
    label: "Activity",
    items: [
      ["enrollments", "Enrollments", faListCheck],
      ["projects", "Projects", faFolderOpen],
    ],
  },
  {
    label: "Platform",
    items: [
      ["analytics", "Analytics", faChartLine],
      ["subscriptions", "Subscriptions", faCreditCard],
      ["notifications", "Notifications", faBell],
    ],
  },
];
const adminLinks = adminSections.flatMap(({ items }) => items);

export default function Workspace({ role = "student" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const [menuPath, setMenuPath] = useState(null);
  const menuButton = useRef(null);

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
  const base = role === "student" ? "/dashboard" : `/${role}`;
  const segment = location.pathname.startsWith("/billing/")
    ? "billing"
    : location.pathname.slice(base.length + 1).split("/")[0];
  const admin = role === "admin";
  const instructor = role === "instructor";
  const collapsible = true;
  const student = role === "student";
  const focused = student && segment === "assessment" && new URLSearchParams(location.search).has("attempt");
  const current = (admin ? adminLinks : navigation[role]).find(
    ([slug]) => slug === segment,
  );
  const menuOpen = menuPath === location.pathname;

  function closeMenu(event) {
    if (
      event.key !== "Escape" ||
      !menuOpen ||
      !menuButton.current?.getClientRects().length
    )
      return;
    setMenuPath(null);
    menuButton.current.focus();
  }
  useEffect(() => {
    document.title = `${current?.[1] ?? "Learning workspace"} | SkillPath AI`;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [location.pathname, current]);
  const icons = [
    faHouse,
    faRoute,
    faCompass,
    faChartLine,
    faSliders,
    faBookOpen,
    faBell,
    faUser,
    faSliders,
  ];
  return (
    <div
      className={
        admin
          ? "sp-workspace admin-workspace"
          : instructor
            ? "sp-workspace instructor-workspace"
            : `sp-workspace student-workspace${focused ? " assessment-focus" : ""}`
      }
    >
      <a className="skip-link" href="#workspace-main">
        Skip to content
      </a>
      <aside
        className="sp-sidebar"
        data-menu-open={collapsible ? menuOpen : undefined}
        onKeyDown={collapsible ? closeMenu : undefined}
      >
        <div
          className={
            admin
              ? "admin-sidebar-brand"
              : instructor
                ? "instructor-sidebar-brand"
                : "student-sidebar-brand"
          }
        >
          <Link to="/" aria-label="SkillPath AI home">
            <BrandLogo className="sp-logo" inverse />
          </Link>
          {collapsible && (
            <button
              type="button"
              ref={menuButton}
              className={
                admin
                  ? "admin-menu-button"
                  : instructor
                    ? "instructor-menu-button"
                    : "student-menu-button"
              }
              aria-controls={
                admin
                  ? "admin-navigation"
                  : instructor
                    ? "instructor-navigation"
                    : "student-navigation"
              }
              aria-expanded={menuOpen}
              onClick={() => setMenuPath(menuOpen ? null : location.pathname)}
            >
              <Icon icon={menuOpen ? faXmark : faBars} /> Menu
            </button>
          )}
        </div>
        {!admin && (
          <p className="sp-workspace-label">
            {role[0].toUpperCase() + role.slice(1)} workspace
          </p>
        )}
        {admin ? (
          <nav
            id="admin-navigation"
            aria-label="admin navigation"
            className="admin-navigation"
          >
            {adminSections.map(({ label, items }) => (
              <div key={label ?? "overview"} className="admin-nav-group">
                {label && <p>{label}</p>}
                <ul>
                  {items.map(([slug, name, icon]) => (
                    <li key={slug}>
                      <Link
                        to={slug ? `/admin/${slug}` : "/admin"}
                        data-section={slug || "overview"}
                        aria-current={segment === slug ? "page" : undefined}
                        onClick={() => setMenuPath(null)}
                      >
                        <Icon icon={icon} /> <span>{name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        ) : (
          <nav
            id={instructor ? "instructor-navigation" : "student-navigation"}
            aria-label={`${role} navigation`}
          >
            {navigation[role].map(([slug, label, icon], index) => (
              <Link
                key={slug}
                to={`${base}${slug ? "/" + slug : ""}`}
                aria-current={segment === slug ? "page" : undefined}
                data-section={slug || "overview"}
                onClick={() => setMenuPath(null)}
              >
                <Icon icon={icon ?? icons[index % icons.length]} />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        )}
        <div className="sp-sidebar-footer">
          <strong>{user.name}</strong>

          <button type="button" onClick={signOut} disabled={signingOut}>
            <Icon icon={faArrowRightFromBracket} />{" "}
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
          {signOutError && <p role="alert">Couldn’t sign out. Try again.</p>}
        </div>
      </aside>
      <main ref={main} id="workspace-main" className="sp-main" tabIndex={-1}>
        <div className="sp-topbar">
          <span>
            {role === "student"
              ? "Your learning space"
              : admin
                ? "Administration"
                : "Instructor workspace"}{" "}
            / <strong>{current?.[1] ?? "Lesson"}</strong>
          </span>
          <div>
            <ThemeToggle />
          </div>
        </div>
        <div className="sp-content">
          {student && segment !== "billing" && (
            <BillingAccessBanner key={location.pathname} />
          )}
          <Suspense fallback={<LoadingScreen />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
