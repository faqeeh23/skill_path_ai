import { WorkspaceSummary, LessonDistribution } from "../../../components/ui/OverviewFeature";
import { Link } from "react-router";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import {
  faArrowRight, faBolt, faBookOpen, faChalkboardUser, faChartLine, faChevronDown,
  faClipboardCheck, faGraduationCap, faRoute, faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";
import { AdminFeedback, AdminStatus } from "../components/AdminData";
import InstructorSection from "../components/InstructorSection";
import useAdminStatistics from "../hooks/useAdminStatistics";
import "./Overview.css";

const numberFormat = new Intl.NumberFormat();
const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const periodDays = 30;

const shortcuts = [
  { to: "curriculum/readiness", title: "Curriculum readiness", description: "Inspect missing content and assign reviewers", icon: faRoute },
  { to: "users", title: "Users", description: "Manage accounts and access", icon: faUsers },
  { to: "instructors", title: "Instructors", description: "Manage teaching accounts", icon: faChalkboardUser },
  { to: "curriculum", title: "Curriculum", description: "Manage paths, goals and skills", icon: faRoute },
  { to: "content", title: "Lessons", description: "Review and publish lessons", icon: faBookOpen },
  { to: "assessments", title: "Assessments", description: "Manage quizzes and submissions", icon: faClipboardCheck },
];

const quickActions = [
  { to: "instructors?add=1", label: "Add instructor", icon: faChalkboardUser },
  { to: "curriculum/paths?add=1", label: "Add learning path", icon: faRoute },
  { to: "content?add=1", label: "Add lesson", icon: faBookOpen },
  { to: "assessments?view=library&add=1", label: "Add assessment", icon: faClipboardCheck },
];

function QuickActions() {
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className="btn btn-primary admin-quick-trigger">
        <Icon icon={faBolt} /> Quick actions <Icon icon={faChevronDown} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className="admin-quick-menu" align="end" sideOffset={8} collisionPadding={12} loop>
          {quickActions.map(({ to, label, icon }) => (
            <Dropdown.Item asChild key={to}>
              <Link to={to}><Icon icon={icon} /> {label}</Link>
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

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

  const statuses = data?.lessons_by_status ?? {};
  const drafts = statuses.draft ?? 0;
  return <div className="admin-overview admin-summary">
    <Header title="Platform overview" action={
      <div className="admin-summary-actions">
        <Link className="btn btn-outline" to="analytics"><Icon icon={faChartLine} /> View analytics</Link>
        <QuickActions />
      </div>
    } />
    <InstructorSection onCreated={retry} />
    {error ? <AdminFeedback title="Could not load platform statistics" error
      action={<button type="button" className="btn btn-outline" onClick={retry}>Try again</button>}>{error}</AdminFeedback>
      : !data ? <AdminFeedback title="Loading platform statistics…" loading />
        : <>
          <MetricStrip data={data} />
          <WorkspaceSummary title={drafts ? drafts + (drafts === 1 ? " draft lesson" : " draft lessons") : "Lesson library"}
            label="Review queue" description="Review lesson content, check video processing and manage publishing."
            to={drafts ? "content?status=draft" : "content"} action={drafts ? "Review drafts" : "Manage lessons"}>
            <LessonDistribution total={countStatuses(statuses)} rows={[
              ["Published", statuses.published ?? 0, "content?status=published"],
              ["Draft", drafts, "content?status=draft"],
              ["Archived", statuses.archived ?? 0, "content?status=archived"],
            ]} />
          </WorkspaceSummary>
        </>}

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
