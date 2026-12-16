import { useId } from "react";
import { faArrowLeft, faArrowRight, faCircleExclamation, faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../../components/ui/SharedUi";

const tones = {
  active: "success", approved: "success", completed: "success", passed: "success",
  published: "success", ready: "success", verified: "success",
  "in progress": "attention", needs_changes: "attention", paused: "attention",
  draft: "attention", pending: "attention", processing: "info", unverified: "attention",
  failed: "danger", rejected: "danger", suspended: "danger",
};

export function AdminStatus({ value, label }) {
  if (!value && !label) return "—";
  const text = label ?? value.replaceAll("_", " ").replace(/^./, (first) => first.toUpperCase());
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

export function AdminSearch({ value, onChange, placeholder = "Search records…" }) {
  return <label className="admin-search">
    <span>Search</span>
    <span><Icon icon={faMagnifyingGlass} />
      <input type="search" name="search" value={value} maxLength={100} placeholder={placeholder}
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
  if (data.last_page <= 1) return null;
  return (
    <nav className="admin-pagination" aria-label={`${title} pagination`}>
      <button type="button" className="btn btn-outline" disabled={data.current_page <= 1}
        onClick={() => onPageChange(data.current_page - 1)}><Icon icon={faArrowLeft} /> Previous</button>
      <span>Page {data.current_page} of {data.last_page}</span>
      <button type="button" className="btn btn-outline" disabled={data.current_page >= data.last_page}
        onClick={() => onPageChange(data.current_page + 1)}>Next <Icon icon={faArrowRight} /></button>
    </nav>
  );
}
