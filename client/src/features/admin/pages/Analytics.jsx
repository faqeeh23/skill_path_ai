import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Download, MessagesSquare, Table2 } from "lucide-react";
import "./Analytics.css";
import { useLanguage } from "../../../hooks/useLanguage";
import { faBookOpen, faChartLine, faClipboardCheck, faGraduationCap, faUsers } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";
import useAdminStatistics from "../hooks/useAdminStatistics";
import { AdminFeedback, AdminResults } from "../components/AdminData";

export default function Analytics() {
  const { t, language } = useLanguage();
  const number = new Intl.NumberFormat(language).format;
  const date = new Intl.DateTimeFormat(language, { month: "short", day: "numeric", timeZone: "UTC" }).format;
  const [days, setDays] = useState(30);
  const { data, error, retry } = useAdminStatistics(days);
  const breakdown = (source, labels) => labels.map(([key, label]) => [label, source?.[key] ?? 0, key]);
  const publishing = [["published", t("Published", "منشور")], ["draft", t("Draft", "مسودة")], ["archived", t("Archived", "مؤرشف")]];
  const groups = [
    {
      title: t("Accounts by role", "الحسابات حسب الدور"),
      icon: faUsers,
      rows: breakdown(data?.users_by_role, [["student", t("Students", "الطلاب")], ["instructor", t("Instructors", "المدرّسون")], ["admin", t("Admins", "المديرون")]]),
    },
    {
      title: t("Lessons by status", "الدروس حسب الحالة"),
      icon: faBookOpen,
      rows: breakdown(data?.lessons_by_status, publishing),
    },
    { title: t("Enrollments by status", "الالتحاقات حسب الحالة"), icon: faGraduationCap, rows: breakdown(data?.enrollments_by_status, [["active", t("Active", "نشط")], ["paused", t("Paused", "متوقف مؤقتاً")]]) },
    { title: t("Assessments by status", "التقييمات حسب الحالة"), icon: faClipboardCheck, rows: breakdown(data?.quizzes_by_status, publishing) },
  ];

  const trend = data?.trends ?? [];
  const series = [
    { key: "registrations", label: t("Registrations", "التسجيلات") },
    { key: "enrollments", label: t("Enrollments", "الالتحاقات") },
  ];
  const activity = data && [
    [t("AI-generated assessments", "تقييمات مولّدة بالذكاء الاصطناعي"), data.ai_quizzes],
    [t("Unique learner–lesson pairs", "أزواج المتعلّمين والدروس الفريدة"), data.tutor_learner_lesson_pairs],
    ...breakdown(data.tutor_messages_by_role, [["user", t("Learner messages", "رسائل المتعلّمين")], ["assistant", t("Tutor replies", "ردود المعلّم")]]),
  ];
  return <div className="analytics">
    <Header title={<><Icon icon={faChartLine} /> {t("Platform analytics", "تحليلات المنصة")}</>}
      action={<div className="analytics-period" role="group" aria-label={t("Trend period", "الفترة الزمنية")}>
        {[7, 30, 90].map(value => <button type="button" key={value} aria-pressed={days === value} onClick={() => setDays(value)}>
          {t(`${value} days`, `${number(value)} ${value === 7 ? "أيام" : "يومًا"}`)}
        </button>)}
      </div>}>
      {trend.length > 0 && <span>{t("Registrations and enrollments", "التسجيلات والالتحاقات")} · {date(new Date(trend[0].date))} – {date(new Date(trend.at(-1).date))}</span>}
    </Header>
    {error && <AdminFeedback title={t("Couldn’t load analytics", "تعذّر تحميل التحليلات")} error
      action={<button type="button" className="btn btn-outline" onClick={retry}>{t("Try again", "حاول مجدداً")}</button>}>{error}</AdminFeedback>}
    {!data && !error && <AdminFeedback title={t("Loading platform statistics…", "جارٍ تحميل إحصاءات المنصة…")} loading />}
    {data && <>
      <div className="analytics-growth">
        <section className="analytics-panel">
          <h2>{t("Daily activity", "النشاط اليومي")}</h2>
          {trend.some(day => day.registrations || day.enrollments)
            ? <TrendChart key={days} rows={trend} series={series} date={date} number={number} />
            : <AdminFeedback title={t("No activity in this period", "لا يوجد نشاط في هذه الفترة")}>{t("Choose a longer period to see more activity.", "اختر فترة أطول لعرض المزيد من النشاط.")}</AdminFeedback>}
        </section>
        <section className="analytics-panel analytics-ranking">
          <h2>{t("Top paths by new enrollments", "أكثر المسارات التحاقًا خلال الفترة")}</h2>
          {data.popular_paths.length ? <ol>
            {data.popular_paths.map((path, i) => <li key={path.id}>
              <Link to={`/admin/enrollments?path_id=${path.id}`} title={t("View all enrollments for this path", "عرض كل التحاقات هذا المسار")}>
                <span className="analytics-rank">{number(i + 1)}</span>
                <bdi>{path.title}</bdi>
                <strong>{number(path.enrollments_count)}</strong>
                <ArrowUpRight size={15} aria-hidden="true" />
                <span className="analytics-bar" aria-hidden="true"><span style={{ width: path.enrollments_count / Math.max(1, data.popular_paths[0].enrollments_count) * 100 + "%" }} /></span>
              </Link>
            </li>)}
          </ol> : <AdminFeedback title={t("No new enrollments", "لا توجد التحاقات جديدة")} />}
        </section>
      </div>
      {trend.length > 0 && <DailyCounts rows={trend} series={series} date={date} number={number} />}
      <h2 className="analytics-heading">{t("Platform totals", "إجماليات المنصة")} <small>{t("All time", "جميع الفترات")}</small></h2>
      <div className="analytics-groups">
        {groups.map(({ title, icon, rows }) => {
          const total = rows.reduce((sum, [, count]) => sum + count, 0);
          return <section key={title} className="analytics-panel analytics-group">
            <h3><Icon icon={icon} /> {title}</h3>
            <strong>{number(total)}</strong>
            <div className="analytics-bar" aria-hidden="true">
              {rows.map(([, count, key]) => <span key={key} style={{ flexGrow: count }} />)}
            </div>
            <dl>{rows.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{number(count)}</dd></div>)}</dl>
          </section>;
        })}
      </div>
      <section className="analytics-panel analytics-ai">
        <h3><MessagesSquare size={19} aria-hidden="true" />{t("AI activity", "نشاط الذكاء الاصطناعي")}</h3>
        <dl>{activity.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{number(count)}</dd></div>)}</dl>
      </section>
    </>}
  </div>;
}

function TrendChart({ rows, series, date, number }) {
  const { t } = useLanguage();
  const last = rows.length - 1;
  const [index, setIndex] = useState(last);
  const current = rows[index];
  const maximum = Math.max(...rows.flatMap(day => series.map(({ key }) => day[key])));
  const step = Math.max(1, Math.ceil(maximum / 4));
  const x = i => 100 * i / Math.max(last, 1);
  const y = value => 100 - value / step * 25;
  const label = i => date(new Date(rows[i].date));
  const description = series.map(({ label, key }) => label + " " + number(current[key])).join(" · ");
  return <>
    <dl className="analytics-legend">
      {series.map(({ key, label }) => <div key={key}>
        <dt>{label}</dt><dd>{number(rows.reduce((sum, row) => sum + row[key], 0))}</dd>
      </div>)}
    </dl>
    <div className="analytics-plot" dir="ltr">
      {[0, 1, 2, 3, 4].map(i => <span key={i} className="analytics-gridline" aria-hidden="true" style={{ bottom: i * 25 + "%" }}>{number(i * step)}</span>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {series.map(({ key }) => <polyline key={key} vectorEffect="non-scaling-stroke"
          points={rows.map((row, i) => x(i) + "," + y(row[key])).join(" ")} />)}
      </svg>
      <div className="analytics-guide" style={{ left: x(index) + "%" }} aria-hidden="true">
        {series.map(({ key }) => <span key={key} style={{ top: y(current[key]) + "%" }} />)}
      </div>
      <input type="range" min={0} max={last} value={index}
        aria-label={t("Explore daily counts", "استعراض الأعداد اليومية")} aria-valuetext={label(index) + " · " + description}
        onChange={event => setIndex(event.target.valueAsNumber)}
        onPointerMove={event => {
          if (event.pointerType !== "mouse") return;
          const bounds = event.currentTarget.getBoundingClientRect();
          setIndex(Math.min(last, Math.max(0, Math.round((event.clientX - bounds.left) / bounds.width * last))));
        }} />
    </div>
    <div className="analytics-axis" dir="ltr" aria-hidden="true">
      {[0, .25, .5, .75, 1].map(fraction => <bdi key={fraction}>{label(Math.round(last * fraction))}</bdi>)}
    </div>
    <div className="analytics-readout"><time dateTime={current.date}>{label(index)}</time><span>{description}</span></div>
  </>;
}

function DailyCounts({ rows, series, date, number }) {
  const { t } = useLanguage();
  const columns = [t("Date", "التاريخ"), ...series.map(item => item.label)];
  const csv = [columns.join(","), ...rows.map(row => [row.date, row.registrations, row.enrollments].join(","))].join("\r\n");
  return <details className="analytics-daily">
    <summary><Table2 size={17} aria-hidden="true" />{t("View daily counts", "عرض الأعداد اليومية")}</summary>
    <a className="btn btn-outline" download={`activity-${rows[0].date}-${rows.at(-1).date}.csv`}
      href={"data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + csv)}>
      <Download size={16} aria-hidden="true" />{t("Download CSV", "تنزيل ملف CSV")}
    </a>
    <div className="analytics-table">
      <AdminResults title={t("Daily activity", "النشاط اليومي")} summary={t(`${rows.length} days`, `عدد الأيام ${number(rows.length)}`)} columns={columns}>
        {rows.map(day => <tr key={day.date}>
          <th scope="row"><time dateTime={day.date}>{date(new Date(day.date))}</time></th>
          <td>{number(day.registrations)}</td><td>{number(day.enrollments)}</td>
        </tr>)}
      </AdminResults>
    </div>
  </details>;
}
