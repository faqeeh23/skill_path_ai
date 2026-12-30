import { useLanguage } from "../../../hooks/useLanguage";
import { faBullseye, faCode, faRoute } from "@fortawesome/free-solid-svg-icons";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { Header, Icon } from "../../../components/ui/SharedUi";

const sections = (t) => [
  { path: "readiness", label: t("Readiness and reviewers", "الجاهزية والمراجعون"), icon: faRoute },
  { path: "paths", label: t("Learning paths", "مسارات التعلّم"), icon: faRoute },
  { path: "goals", label: t("Career goals", "الأهداف المهنية"), icon: faBullseye },
  { path: "skills", label: t("Skill library", "مكتبة المهارات"), icon: faCode },
];

export default function Curriculum() {
  const { t } = useLanguage();
  return (
    <div className="admin-curriculum">
      <Header title={t("Curriculum", "المنهج")}>
        {t("Connect career goals to learning paths and build each path from shared skills.", "اربط الأهداف المهنية بمسارات التعلّم، واختر مهارات كل مسار من المكتبة المشتركة.")}
      </Header>
      <nav className="admin-curriculum-nav" aria-label={t("Curriculum sections", "أقسام المنهج")}>
        {sections(t).map(({ path, label, icon }) => (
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
