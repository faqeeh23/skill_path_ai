import { useLanguage } from "../../hooks/useLanguage";
import * as Dialog from "@radix-ui/react-dialog";
import { showMessage } from "../../lib/alerts";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faRoute, faCompass, faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import { useTheme } from "../../hooks/useTheme";

export function Icon({ icon = faRoute }) {
  return <FontAwesomeIcon icon={icon} aria-hidden="true" />;
}
export function Header({ eyebrow, title, children, action, as: Heading = "h1" }) {
  return (
    <header className="sp-page-heading">
      <div>
        {eyebrow && <p className="sp-eyebrow">{eyebrow}</p>}
        <Heading>{title}</Heading>
        {children && <p>{children}</p>}
      </div>
      {action}
    </header>
  );
}
export function Notice({ children, error = false, tone = "success" }) {
  const last = useRef(children);
  useEffect(() => {
    if (children !== last.current && typeof children === "string" && children) {
      showMessage({
        text: children,
        icon: error ? "error" : tone,
        toast: true,
        showCloseButton: true,
        closeButtonAriaLabel: "Dismiss notification",
        position: "top-end",
        timer: 4500,
        timerProgressBar: true,
        showConfirmButton: false,
      });
    }
    last.current = children;
  }, [children, error, tone]);
  return children ? (
    <p
      className={`sp-notice ${error ? "error" : tone}`}
      role={error ? "alert" : "status"}
    >
      {children}
    </p>
  ) : null;
}
export function Empty({ title, children, to, label }) {
  return (
    <section className="sp-panel sp-empty">
      <Icon icon={faCompass} />
      <h2>{title}</h2>
      <p>{children}</p>
      {to && (
        <Link className="btn btn-primary" to={to}>
          {label}
        </Link>
      )}
    </section>
  );
}
export function Confirm({
  title,
  children,
  onConfirm,
  onCancel,
  label = "Confirm",
  destructive = false,
  busy = false,
}) {
  const { t } = useLanguage();
  const [previousFocus] = useState(() => document.activeElement);
  const cancelButton = useRef(null);
  const submitting = useRef(false);

  function dismiss(event) {
    event.preventDefault();
    if (!busy && !submitting.current) onCancel();
  }

  async function submit() {
    if (busy || submitting.current) return;
    submitting.current = true;
    try {
      await onConfirm();
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="sp-modal-overlay" />
        <Dialog.Content
          role="alertdialog"
          className="sp-confirm-dialog"
          aria-describedby={undefined}
          aria-busy={busy}
          onEscapeKeyDown={dismiss}
          onPointerDownOutside={dismiss}
          onOpenAutoFocus={(event) => { event.preventDefault(); cancelButton.current?.focus(); }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (previousFocus?.isConnected) previousFocus.focus();
          }}
        >
          <Dialog.Title>{title}</Dialog.Title>
          <div className="sp-confirm-body">{children}</div>
          <div className="sp-confirm-actions">
            <button type="button" className="btn btn-outline" ref={cancelButton} onClick={dismiss} disabled={busy}>{t("Cancel", "إلغاء")}</button>
            <button type="button" className={destructive ? "btn btn-destructive" : "btn btn-primary"} onClick={submit} disabled={busy}>{busy ? t("Working…", "جارٍ التنفيذ…") : label}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ThemeToggle() {
  const { t } = useLanguage();
  const { theme, toggle } = useTheme();
  return (
    <button
      className="sp-icon-button"
      type="button"
      aria-label={t(`Switch to ${theme === "light" ? "dark" : "light"} mode`, theme === "light" ? "استخدم المظهر الداكن" : "استخدم المظهر الفاتح")}
      onClick={toggle}
    >
      <Icon icon={theme === "light" ? faMoon : faSun} />
    </button>
  );
}
