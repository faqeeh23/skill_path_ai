import { Link } from "react-router";
import {
  faArrowRight, faBookOpen, faChalkboardUser, faChartLine, faClipboardCheck, faGraduationCap, faRoute, faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";
import { AdminFeedback, AdminStatus } from "../components/AdminData";
import useAdminStatistics from "../hooks/useAdminStatistics";
import "./Overview.css";

const numberFormat = new Intl.NumberFormat();
const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const periodDays = 30;

const shortcuts = [
  { to: "curriculum/readiness", title: "Curriculum readiness", description: "Inspect missing content and assign reviewers", icon: faRoute },
  { to: "users", title: "Users", description: "Manage accounts and access", icon: faUsers },
  { to: "instructors?add=1", title: "Add instructor", description: "Create a teaching account", icon: faChalkboardUser },
  { to: "curriculum", title: "Curriculum", description: "Manage paths, goals and skills", icon: faRoute },
  { to: "content", title: "Lessons", description: "Review and publish lessons", icon: faBookOpen },
  { to: "assessments", title: "Assessments", description: "Manage quizzes and submissions", icon: faClipboardCheck },
];

function MetricStrip({ data }) {
  const totals = (data.trends ?? []).reduce((counts, day) => ({
    registrations: counts.registrations + day.registrations,
    enrollments: counts.enrollments + day.enrollments,
  }), { registrations: 0, enrollments: 0 });
  const metrics = [
    { label: "Registered users", value: data.users, icon: faUsers, detail: numberFormat.format(totals.registrations) + " registered in the last 30 days" },
    { label: "Enrollments", value: data.enrollments, icon: faGraduationCap, detail: numberFormat.format(totals.enrollments) + " in the last 30 days" },
    { label: "Active paths", value: data.active_paths, icon: faRoute, detail: "of " + numberFormat.format(data.paths) + " learning paths" },
    { label: "Published lessons", value: data.lessons_by_status?.published ?? 0, icon: faBookOpen, detail: "of " + numberFormat.format(countStatuses(data.lessons_by_status)) + " lessons" },
  ];

  return <dl className="admin-summary-metrics" aria-label="Platform totals">
    {metrics.map(({ label, value, icon, detail }) => (
      <div key={label}>
        <dt><Icon icon={icon} /> {label}</dt>
        <dd>{numberFormat.format(value)}</dd>
        <dd className="admin-summary-context">{detail}</dd>
      </div>
    ))}
  </dl>;
}

function countStatuses(statuses) {
  return Object.values(statuses ?? {}).reduce((total, count) => total + count, 0);
}

function RecentEnrollments({ enrollments }) {
  return <section className="admin-overview-panel admin-summary-enrollments" aria-labelledby="overview-enrollments">
    <header>
      <h2 id="overview-enrollments">Recent enrollments</h2>
      <Link to="enrollments">All enrollments</Link>
    </header>
    {enrollments.length ? <ul className="admin-summary-enrollment-list">
      {enrollments.map((item) => {
        const date = item.enrolled_at ? new Date(item.enrolled_at) : null;
        const initials = item.user?.name?.trim().split(/\s+/).slice(0, 2)
          .map((word) => Array.from(word)[0]).join("").toLocaleUpperCase();
        const filters = new URLSearchParams({ user_id: item.user_id, path_id: item.path_id });
        return <li key={item.id}>
          <Link to={"enrollments?" + filters}>
            <span className="admin-summary-initials" aria-hidden="true">{initials || "?"}</span>
            <span className="admin-summary-person">
              <strong>{item.user?.name ?? "Unknown learner"}</strong>
              <span>{item.path?.title ?? "Unknown path"}</span>
            </span>
            <span className="admin-summary-enrollment-meta">
              <AdminStatus value={item.status} />
              {date && Number.isFinite(date.getTime()) && <time dateTime={item.enrolled_at}>{dateFormat.format(date)}</time>}
            </span>
          </Link>
        </li>;
      })}
    </ul> : <p className="admin-summary-empty">There are no enrollments yet.</p>}
  </section>;
}

function ManagementLinks() {
  return <section className="admin-overview-panel admin-summary-manage" aria-labelledby="overview-management">
    <header><h2 id="overview-management">Manage platform</h2></header>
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
  </section>;
}

function SummaryPanel({ id, title, rows }) {
  return <section className="admin-overview-panel" aria-labelledby={id}>
    <header><h2 id={id}>{title}</h2></header>
    <dl className="admin-activity">
      {rows.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{numberFormat.format(value)}</dd></div>
      ))}
    </dl>
  </section>;
}

export default function Overview() {
  const { data, error, retry } = useAdminStatistics(periodDays);

  return <div className="admin-overview admin-summary">
    <Header title="Platform overview" action={
      <Link className="btn btn-outline" to="analytics"><Icon icon={faChartLine} /> View analytics</Link>
    } />
    {error ? <AdminFeedback title="Could not load platform statistics" error
      action={<button type="button" className="btn btn-outline" onClick={retry}>Try again</button>}>{error}</AdminFeedback>
      : !data ? <AdminFeedback title="Loading platform statistics…" loading />
        : <MetricStrip data={data} />}

    <div className="admin-summary-grid">
      {data && <div className="admin-summary-primary">
        <RecentEnrollments enrollments={data.recent_enrollments ?? []} />
        <div className="admin-summary-breakdowns">
          <SummaryPanel id="overview-curriculum" title="Curriculum" rows={[
            ["Career goals", data.career_goals],
            ["Skills", data.skills],
            ["Published assessments", data.quizzes_by_status?.published ?? 0],
          ]} />
          <SummaryPanel id="overview-submissions" title="Submissions" rows={[
            ["Assessments", data.assessment_submissions],
            ["Projects", data.project_submissions],
          ]} />
        </div>
      </div>}
      <div className="admin-summary-secondary">
        <ManagementLinks />
        {data && <SummaryPanel id="overview-accounts" title="Accounts" rows={[
          ["Students", data.users_by_role?.student ?? 0],
          ["Instructors", data.users_by_role?.instructor ?? 0],
          ["Active accounts", data.active_users],
          ["Suspended accounts", data.suspended_users],
        ]} />}
      </div>
    </div>
  </div>;
}
