import { useLanguage } from "../../../hooks/useLanguage";
import { useId } from "react";
import { faArrowLeft, faArrowRight, faCircleExclamation, faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../../components/ui/SharedUi";

const arabicStatuses = {
  active: "نشط", inactive: "غير نشط", approved: "معتمد", completed: "مكتمل", passed: "ناجح",
  published: "منشور", ready: "جاهز", verified: "موثّق", "in progress": "قيد التنفيذ",
  needs_changes: "مطلوب تعديل", paused: "متوقف مؤقتاً", draft: "مسودة", pending: "قيد الانتظار",
  processing: "قيد المعالجة", unverified: "غير موثّق", failed: "فشل", rejected: "مرفوض",
  suspended: "موقوف", archived: "مؤرشف", uploaded: "مرفوع", transcribing: "قيد التفريغ",
};

const tones = {
  active: "success", approved: "success", completed: "success", passed: "success",
  published: "success", ready: "success", verified: "success",
  "in progress": "attention", needs_changes: "attention", paused: "attention",
  draft: "attention", pending: "attention", processing: "info", unverified: "attention",
  failed: "danger", rejected: "danger", suspended: "danger",
};

export function AdminStatus({ value, label }) {
  const { t } = useLanguage();
  if (!value && !label) return "—";
  const english = value?.replaceAll("_", " ").replace(/^./, (first) => first.toUpperCase());
  const text = label ?? t(english, arabicStatuses[value]);
  return <span className="admin-status" data-tone={tones[value] ?? "neutral"}>{text}</span>;
}

export function AdminFeedback({ title, children, action, error = false, loading = false, icon }) {
  return (
    <div className="admin-feedback" data-kind={error ? "error" : loading ? "loading" : "empty"}>
      <div role={error ? "alert" : "status"}>
        {loading ? <span className="admin-loading-indicator" aria-hidden="true" />
          : <Icon icon={icon ?? (error ? faCircleExclamation : faMagnifyingGlass)} />}
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function AdminSearch({ value, onChange, placeholder }) {
  const { t } = useLanguage();
  return <label className="admin-search">
    <span>{t("Search", "بحث")}</span>
    <span><Icon icon={faMagnifyingGlass} />
      <input type="search" name="search" value={value} maxLength={100} placeholder={placeholder ?? t("Search records…", "البحث في السجلات…")}
        onChange={(event) => onChange(event.target.value)} />
    </span>
  </label>;
}

export function AdminResults({ title, summary, columns, children, focusRef }) {
  const caption = useId();
  return (
    <div ref={focusRef} className="sp-panel sp-table-scroll admin-results" role="region" aria-labelledby={caption} tabIndex={0}>
      <table>
        <caption id={caption}><strong>{title}</strong><span>{summary}</span></caption>
        <thead><tr>{columns.map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function AdminPagination({ title, data, onPageChange }) {
  const { t } = useLanguage();
  if (data.last_page <= 1) return null;
  return (
    <nav className="admin-pagination" aria-label={t(`${title} pagination`, `صفحات ${title}`)}>
      <button type="button" className="btn btn-outline" disabled={data.current_page <= 1}
        onClick={() => onPageChange(data.current_page - 1)}><Icon icon={faArrowLeft} /> {t("Previous", "السابق")}</button>
      <span>{t("Page", "الصفحة")} {data.current_page} {t("of", "من")} {data.last_page}</span>
      <button type="button" className="btn btn-outline" disabled={data.current_page >= data.last_page}
        onClick={() => onPageChange(data.current_page + 1)}>{t("Next", "التالي")} <Icon icon={faArrowRight} /></button>
    </nav>
  );
}
