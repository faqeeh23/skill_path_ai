import { faBullseye, faCode, faRoute } from "@fortawesome/free-solid-svg-icons";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { Header, Icon } from "../../../components/ui/SharedUi";

const sections = [
  { path: "readiness", label: "Readiness and reviewers", icon: faRoute },
  { path: "paths", label: "Learning paths", icon: faRoute },
  { path: "goals", label: "Career goals", icon: faBullseye },
  { path: "skills", label: "Skill library", icon: faCode },
];

export default function Curriculum() {
  return (
    <div className="admin-curriculum">
      <Header title="Curriculum">
        Connect career goals to learning paths and build each path from shared skills.
      </Header>
      <nav className="admin-curriculum-nav" aria-label="Curriculum sections">
        {sections.map(({ path, label, icon }) => (
          <NavLink key={path} to={path} end>
            <Icon icon={icon} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="admin-curriculum-content"><Outlet /></div>
    </div>
  );
}

export function CurriculumRedirect({ section = "paths" }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: `/admin/curriculum/${section}`, search, hash }} replace />;
}
