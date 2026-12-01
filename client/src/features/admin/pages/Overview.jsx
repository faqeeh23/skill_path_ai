import { Link } from "react-router";
import {
  faArrowRight, faBookOpen, faBullseye, faClipboardCheck, faFolderOpen,
  faGraduationCap, faRoute, faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";
import useAdminStatistics from "../hooks/useAdminStatistics";
import { AdminFeedback } from "../components/AdminData";

const shortcuts = [
  { to: "users", title: "Users", description: "Find learners and manage account access.", icon: faUsers },
  { to: "curriculum", title: "Curriculum", description: "Manage career goals, learning paths, and shared skills.", icon: faRoute },
  { to: "content", title: "Lessons", description: "Find lessons and review their publishing status.", icon: faBookOpen },
];

export default function Overview() {
  const { data, error, retry } = useAdminStatistics();
  const metrics = [
    { label: "Registered users", value: data?.users, icon: faUsers },
    { label: "Active learning paths", value: data?.active_paths, icon: faRoute },
    { label: "Enrollments", value: data?.enrollments, icon: faGraduationCap },
    { label: "Published lessons", value: data?.lessons_by_status.published ?? 0, icon: faBookOpen },
  ];
  const accounts = [
    { label: "Students", value: data?.users_by_role.student ?? 0 },
    { label: "Instructors", value: data?.users_by_role.instructor ?? 0 },
    { label: "Active accounts", value: data?.active_users },
    { label: "Suspended accounts", value: data?.suspended_users },
  ];
  const activity = [
    { label: "Career goals", value: data?.career_goals, icon: faBullseye },
    { label: "Skills", value: data?.skills, icon: faGraduationCap },
    { label: "Total paths", value: data?.paths, icon: faRoute },
    { label: "Total lessons", value: data ? Object.values(data.lessons_by_status).reduce((sum, count) => sum + count, 0) : 0, icon: faBookOpen },
    { label: "Published assessments", value: data?.quizzes_by_status.published ?? 0, icon: faClipboardCheck },
    { label: "Submitted assessments", value: data?.assessment_submissions, icon: faGraduationCap },
    { label: "Project submissions", value: data?.project_submissions, icon: faFolderOpen },
  ];

  return (
    <div className="admin-overview">
      <Header title="Platform overview">Track learning activity and access your management tools.</Header>
      {error && <AdminFeedback title="Couldn’t load the overview" error
        action={<button type="button" className="btn btn-outline" onClick={retry}>Try again</button>}>{error}</AdminFeedback>}
      {!data && !error && <AdminFeedback title="Loading platform statistics…" loading />}

      {data && <dl className="admin-metrics">
        {metrics.map(({ label, value, icon }) => (
          <div key={label}>
            <dt><Icon icon={icon} /> {label}</dt>
            <dd>{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>}

      <div className="admin-overview-grid">
        {data && <section className="admin-overview-panel" aria-labelledby="admin-activity">
          <header>
            <h2 id="admin-activity">Learning activity</h2>
            <Link to="/admin/analytics">View analytics <Icon icon={faArrowRight} /></Link>
          </header>
          <dl className="admin-activity">
            {activity.map(({ label, value, icon }) => (
              <div key={label}>
                <dt><Icon icon={icon} /> {label}</dt>
                <dd>{value.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
        </section>}

        <section className="admin-overview-panel" aria-labelledby="admin-shortcuts">
          <header><h2 id="admin-shortcuts">Management shortcuts</h2></header>
          <ul className="admin-shortcuts">
            {shortcuts.map(({ to, title, description, icon }) => (
              <li key={to}>
                <Link to={to}>
                  <Icon icon={icon} />
                  <span><strong>{title}</strong><small>{description}</small></span>
                  <Icon icon={faArrowRight} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {data && <div className="admin-overview-grid">
      <section className="admin-overview-panel">
        <header><h2>Accounts</h2><Link to="users">Manage accounts <Icon icon={faArrowRight} /></Link></header>
        <dl className="admin-activity">{accounts.map(({ label, value }) => (
          <div key={label}><dt>{label}</dt><dd>{value.toLocaleString()}</dd></div>
        ))}</dl>
      </section>
      <section className="admin-overview-panel">
        <header><h2>Recent enrollments</h2><Link to="enrollments">View all <Icon icon={faArrowRight} /></Link></header>
        {data.recent_enrollments.length ? <ul className="admin-shortcuts">{data.recent_enrollments.map((item) =>
          <li key={item.id}><Link to={`enrollments?user_id=${item.user_id}&path_id=${item.path_id}`}>
            <Icon icon={faGraduationCap} /><span><strong>{item.user.name}</strong><small>{item.path.title} · {new Date(item.enrolled_at).toLocaleDateString()}</small></span>
            <Icon icon={faArrowRight} />
          </Link></li>)}</ul> : <AdminFeedback title="No enrollments yet">New enrollments will appear here.</AdminFeedback>}
      </section>
      </div>}
    </div>
  );
}
