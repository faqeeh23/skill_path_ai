import { useLanguage } from "../../../hooks/useLanguage";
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

const periodDays = 30;

const shortcuts = (t) => [
  { to: "curriculum/readiness", title: t("Curriculum readiness", "جاهزية المناهج"), description: t("Inspect missing content and assign reviewers", "تحقق من المحتوى الناقص وعيّن المراجعين"), icon: faRoute },
  { to: "users", title: t("Users", "المستخدمون"), description: t("Manage accounts and access", "إدارة الحسابات والصلاحيات"), icon: faUsers },
  { to: "instructors", title: t("Instructors", "المدرّسون"), description: t("Manage teaching accounts", "إدارة حسابات المدرّسين"), icon: faChalkboardUser },
  { to: "curriculum", title: t("Curriculum", "المنهج"), description: t("Manage paths, goals and skills", "إدارة المسارات والأهداف والمهارات"), icon: faRoute },
  { to: "content", title: t("Lessons", "الدروس"), description: t("Review and publish lessons", "مراجعة الدروس ونشرها"), icon: faBookOpen },
  { to: "assessments", title: t("Assessments", "التقييمات"), description: t("Manage quizzes and submissions", "إدارة الاختبارات والتسليمات"), icon: faClipboardCheck },
];

const quickActions = (t) => [
  { to: "instructors?add=1", label: t("Add instructor", "إضافة مدرّس"), icon: faChalkboardUser },
  { to: "curriculum/paths?add=1", label: t("Add learning path", "إضافة مسار تعلّم"), icon: faRoute },
  { to: "content?add=1", label: t("Add lesson", "إضافة درس"), icon: faBookOpen },
  { to: "assessments?view=library&add=1", label: t("Add assessment", "إضافة تقييم"), icon: faClipboardCheck },
];

function QuickActions() {
  const { t } = useLanguage();
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className="btn btn-primary admin-quick-trigger">
        <Icon icon={faBolt} /> {t("Quick actions", "إجراءات سريعة")} <Icon icon={faChevronDown} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className="admin-quick-menu" align="end" sideOffset={8} collisionPadding={12} loop>
          {quickActions(t).map(({ to, label, icon }) => (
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
  const { t } = useLanguage();
  const numberFormat = new Intl.NumberFormat(t("en", "ar"));
  const totals = (data.trends ?? []).reduce((counts, day) => ({
    registrations: counts.registrations + day.registrations,
    enrollments: counts.enrollments + day.enrollments,
  }), { registrations: 0, enrollments: 0 });
  const metrics = [
    { label: t("Registered users", "المستخدمون المسجّلون"), value: data.users, icon: faUsers, detail: numberFormat.format(totals.registrations) + t(" registered in the last 30 days", " سجّلوا خلال آخر ٣٠ يوماً") },
    { label: t("Enrollments", "الالتحاقات"), value: data.enrollments, icon: faGraduationCap, detail: numberFormat.format(totals.enrollments) + t(" in the last 30 days", " خلال آخر ٣٠ يوماً") },
    { label: t("Active paths", "المسارات النشطة"), value: data.active_paths, icon: faRoute, detail: t("of ", "من أصل ") + numberFormat.format(data.paths) + t(" learning paths", " مسار تعلّم") },
    { label: t("Published lessons", "الدروس المنشورة"), value: data.lessons_by_status?.published ?? 0, icon: faBookOpen, detail: t("of ", "من أصل ") + numberFormat.format(countStatuses(data.lessons_by_status)) + t(" lessons", " درساً") },
  ];

  return <dl className="admin-summary-metrics" aria-label={t("Platform totals", "إحصاءات المنصة")}>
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
  const { t } = useLanguage();
  const dateFormat = new Intl.DateTimeFormat(t("en", "ar"), { month: "short", day: "numeric", year: "numeric" });
  return <section className="admin-overview-panel admin-summary-enrollments" aria-labelledby="overview-enrollments">
    <header>
      <h2 id="overview-enrollments">{t("Recent enrollments", "أحدث الالتحاقات")}</h2>
      <Link to="enrollments">{t("All enrollments", "كل الالتحاقات")}</Link>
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
              <strong>{item.user?.name ?? t("Unknown learner", "متعلّم غير معروف")}</strong>
              <span>{item.path?.title ?? t("Unknown path", "مسار غير معروف")}</span>
            </span>
            <span className="admin-summary-enrollment-meta">
              <AdminStatus value={item.status} />
              {date && Number.isFinite(date.getTime()) && <time dateTime={item.enrolled_at}>{dateFormat.format(date)}</time>}
            </span>
          </Link>
        </li>;
      })}
    </ul> : <p className="admin-summary-empty">{t("There are no enrollments yet.", "لا توجد التحاقات بعد.")}</p>}
  </section>;
}

function ManagementLinks() {
  const { t } = useLanguage();
  return <section className="admin-overview-panel admin-summary-manage" aria-labelledby="overview-management">
    <header><h2 id="overview-management">{t("Manage platform", "إدارة المنصة")}</h2></header>
    <ul className="admin-shortcuts">
      {shortcuts(t).map(({ to, title, description, icon }) => (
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
  const { language } = useLanguage();
  const numberFormat = new Intl.NumberFormat(language);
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
  const { t } = useLanguage();
  const { data, error, retry } = useAdminStatistics(periodDays);

  const statuses = data?.lessons_by_status ?? {};
  const drafts = statuses.draft ?? 0;
  const pending = data?.pending_lesson_reviews ?? 0;
  return <div className="admin-overview admin-summary">
    <Header title={t("Platform overview", "نظرة عامة على المنصة")} action={
      <div className="admin-summary-actions">
        <Link className="btn btn-outline" to="analytics"><Icon icon={faChartLine} /> {t("View analytics", "عرض التحليلات")}</Link>
        <QuickActions />
      </div>
    } />
    <InstructorSection onCreated={retry} instructorCount={data?.users_by_role?.instructor} />
    {error ? <AdminFeedback title={t("Could not load platform statistics", "تعذّر تحميل إحصاءات المنصة")} error
      action={<button type="button" className="btn btn-outline" onClick={retry}>{t("Try again", "حاول مجدداً")}</button>}>{error}</AdminFeedback>
      : !data ? <AdminFeedback title={t("Loading platform statistics…", "جارٍ تحميل إحصاءات المنصة…")} loading />
        : <>
          <MetricStrip data={data} />
          <WorkspaceSummary title={pending ? t(`${pending} ${pending === 1 ? "lesson" : "lessons"} awaiting review`, `دروس بانتظار المراجعة (${pending})`) : t("Lesson library", "مكتبة الدروس")}
            label={t("Review queue", "قائمة المراجعة")} description={t("Review lesson content, check video processing and manage publishing.", "راجع محتوى الدروس وتابع معالجة الفيديو وتولَّ إدارة النشر.")}
            to={pending ? "content?status=pending" : "content"} action={pending ? t("Review submissions", "مراجعة الطلبات") : t("Manage lessons", "إدارة الدروس")}>
            <LessonDistribution total={countStatuses(statuses)} rows={[
              [t("Published", "منشور"), statuses.published ?? 0, "content?status=published"],
              [t("Draft", "مسودة"), drafts, "content?status=draft"],
              [t("Archived", "مؤرشف"), statuses.archived ?? 0, "content?status=archived"],
            ]} />
          </WorkspaceSummary>
        </>}

    <div className="admin-summary-grid">
      {data && <div className="admin-summary-primary">
        <RecentEnrollments enrollments={data.recent_enrollments ?? []} />
        <div className="admin-summary-breakdowns">
          <SummaryPanel id="overview-curriculum" title={t("Curriculum", "المنهج")} rows={[
            [t("Career goals", "الأهداف المهنية"), data.career_goals],
            [t("Skills", "المهارات"), data.skills],
            [t("Published assessments", "التقييمات المنشورة"), data.quizzes_by_status?.published ?? 0],
          ]} />
          <SummaryPanel id="overview-submissions" title={t("Submissions", "التسليمات")} rows={[
            [t("Assessments", "التقييمات"), data.assessment_submissions],
            [t("Projects", "المشاريع"), data.project_submissions],
          ]} />
        </div>
      </div>}
      <div className="admin-summary-secondary">
        <ManagementLinks />
        {data && <SummaryPanel id="overview-accounts" title={t("Accounts", "الحسابات")} rows={[
          [t("Students", "الطلاب"), data.users_by_role?.student ?? 0],
          [t("Instructors", "المدرّسون"), data.users_by_role?.instructor ?? 0],
          [t("Active accounts", "الحسابات النشطة"), data.active_users],
          [t("Suspended accounts", "الحسابات الموقوفة"), data.suspended_users],
        ]} />}
      </div>
    </div>
  </div>;
}
