import { Link } from "react-router";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Button, Reveal } from "./WorkspacePrimitives";
import Summit from "./Summit";
import "../../features/student/Overview.css";

export default function OverviewFeature({ label, title, headingId, description, to, action, artwork, reason, children }) {
  return <Reveal className="currentLesson" aria-labelledby={headingId}>
    {artwork ?? <Summit />}
    <div className="lessonDetails">
      <span className="continueLabel">{label}</span>
      <h2 id={headingId}>{title}</h2>
      <p>{description}</p>
      {reason && <p className="dashboard-step-reason">{reason}</p>}
      <div className="actions">
        <Button to={to}>{action}<ArrowRight size={16} /></Button>
        {children}
      </div>
    </div>
  </Reveal>;
}

export function WorkspaceSummary({ title, description, to, action, label, children }) {
  return <div className="hub ops">
    <div className="opsGrid opsTop">
      <OverviewFeature label={label} title={title} headingId="workspace-priority"
        description={description} to={to} action={action} />
      {children}
    </div>
  </div>;
}

export function LessonDistribution({ rows, total }) {
  const colors = ["var(--success)", "var(--warning)", "var(--tone-violet)"];
  const segments = rows.map(([, count], i) => ({
    share: 100 * count / (total || 1),
    offset: rows.slice(0, i).reduce((sum, [, value]) => sum + value, 0) * 100 / (total || 1),
  }));
  return <section className="dashPanel opsBox breakdown">
    <h2>Lesson status</h2>
    <div className="dataRing">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="none" stroke="var(--line)" strokeWidth="11" />
        {segments.map(({share, offset}, i) => share > 0 && <circle key={rows[i][0]} cx="60" cy="60" r="50"
          fill="none" stroke={colors[i]} strokeWidth="11" pathLength="100"
          strokeDasharray={Math.max(.2, share - (share === 100 ? 0 : 1)) + " 100"} strokeDashoffset={-offset} />)}
      </svg>
      <div><b>{total}</b><small>Total lessons</small></div>
    </div>
    <div className="statusLinks">
      {rows.map(([name, count, url], i) => {
        const label = <><i style={{ background: colors[i] }} />{name}<b>{count}</b></>;
        return url ? <Link key={name} to={url}>{label}<ChevronRight size={14} /></Link>
          : <span key={name}>{label}</span>;
      })}
    </div>
  </section>;
}
