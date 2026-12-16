import { faBookOpen, faChartLine, faClipboardCheck, faGraduationCap, faUsers } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";
import useAdminStatistics from "../hooks/useAdminStatistics";
import { AdminFeedback, AdminResults } from "../components/AdminData";

export default function Analytics() {
  const [days, setDays] = useState(30);
  const { data, error, retry } = useAdminStatistics(days);
  const breakdown = (source, labels) => labels.map(([key, label]) => [label, source?.[key] ?? 0, key]);
  const publishing = [["published", "Published"], ["draft", "Draft"], ["archived", "Archived"]];
  const groups = [
    {
      title: "Accounts by role",
      icon: faUsers,
      rows: breakdown(data?.users_by_role, [["student", "Students"], ["instructor", "Instructors"], ["admin", "Admins"]]),
    },
    {
      title: "Lessons by status",
      icon: faBookOpen,
      rows: breakdown(data?.lessons_by_status, publishing),
    },
    { title: "Enrollments by status", icon: faGraduationCap, rows: breakdown(data?.enrollments_by_status, [["active", "Active"], ["paused", "Paused"]]) },
    { title: "Assessments by status", icon: faClipboardCheck, rows: breakdown(data?.quizzes_by_status, publishing) },
  ];

  return (
    <div className="admin-overview">
      <Header title={<><Icon icon={faChartLine} /> Platform analytics</>}>
        Review enrollment, publishing, account, and AI tutor activity.
      </Header>
      <div className="sp-toolbar admin-record-toolbar"><label>Trend period
        <select value={days} onChange={(event) => setDays(Number(event.target.value))}>
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
        </select>
      </label></div>
      {error && <AdminFeedback title="Couldn’t load analytics" error
        action={<button type="button" className="btn btn-outline" onClick={retry}>Try again</button>}>{error}</AdminFeedback>}
      {!data && !error && <AdminFeedback title="Loading platform statistics…" loading />}
      {data && <>
      <div className="admin-overview-grid">
        <section className="admin-overview-panel">
          <header><h2>Registration and enrollment trends</h2></header>
          {data.trends.some((day) => day.registrations || day.enrollments)
            ? <TrendChart data={data.trends} /> : <AdminFeedback title="No activity in this period">Choose a longer trend period to see more activity.</AdminFeedback>}
        </section>
        <section className="admin-overview-panel">
          <header><h2>Paths by new enrollments</h2></header>
          {data.popular_paths.length > 0 ? <dl className="admin-activity">{data.popular_paths.map((path) =>
            <div key={path.id}><dt>{path.title}</dt><dd>{path.enrollments_count}</dd></div>)}</dl> : <AdminFeedback title="No new enrollments" />}
        </section>
      </div>
      <div className="admin-overview-grid">
        {groups.map(({ title, icon, rows }) => (
          <section className="admin-overview-panel" key={title}>
            <header><h2><Icon icon={icon} /> {title}</h2></header>
            <dl className="admin-activity admin-breakdown">
              {rows.map(([label, count, category]) => (
                <div key={label} data-category={category}>
                  <dt>{label}</dt>
                  <dd>{count.toLocaleString()}</dd>
                  <meter aria-hidden="true" min={0} max={Math.max(rows.reduce((total, [, value]) => total + value, 0), 1)} value={count} />
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <section className="admin-overview-panel">
        <header><h2>AI activity</h2></header>
        <dl className="admin-activity">
          <div><dt>AI-generated assessments</dt><dd>{data.ai_quizzes.toLocaleString()}</dd></div>
          <div><dt>Lessons per learner with tutor activity (unique pairs)</dt><dd>{data.tutor_learner_lesson_pairs.toLocaleString()}</dd></div>
          {breakdown(data.tutor_messages_by_role, [["user", "Learner messages"], ["assistant", "Tutor replies"]]).map(([label, count]) =>
            <div key={label}><dt>{label}</dt><dd>{count.toLocaleString()}</dd></div>)}
        </dl>
      </section>
      </>}
    </div>
  );
}
import { useState } from "react";

const dateLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

function TrendChart({ data }) {
  const max = Math.max(1, ...data.map((day) => Math.max(day.registrations, day.enrollments)));
  return <div className="admin-trend-content">
    <p className="admin-trend-legend"><span>Registrations</span><span>Enrollments</span></p>
    <div className="admin-trend-chart" aria-hidden="true">
      <div className="admin-trend-scale"><span>{max}</span><span>0</span></div>
      <div className="admin-trend">{data.map((day) => <div key={day.date}
        title={`${day.date} · ${day.registrations} registrations, ${day.enrollments} enrollments`}>
        <span style={{ height: day.registrations / max * 100 + "%" }} />
        <span style={{ height: day.enrollments / max * 100 + "%" }} />
      </div>)}</div>
    </div>
    <p className="admin-trend-dates"><span>{dateLabel.format(new Date(data[0].date))}</span><span>{dateLabel.format(new Date(data.at(-1).date))}</span></p>
    <details><summary>View daily counts</summary>
      <AdminResults title="Daily activity" summary={`${data.length} days`} columns={["Date", "Registrations", "Enrollments"]}>
        {data.map((day) => <tr key={day.date}>
          <th scope="row"><time dateTime={day.date}>{dateLabel.format(new Date(day.date))}</time></th>
          <td>{day.registrations.toLocaleString()}</td><td>{day.enrollments.toLocaleString()}</td>
        </tr>)}
      </AdminResults>
    </details>
  </div>;
}
