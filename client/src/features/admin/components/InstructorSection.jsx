import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowRight, UserPlus, UsersRound } from "lucide-react";
import { adminError, saveAdmin } from "../services/adminService";

export default function InstructorSection({ onCreated, directory = false, instructorCount }) {
  const { t, language } = useLanguage();
  const [params, setParams] = useSearchParams();
  const open = params.get("add") === "1";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const trigger = useRef(null);
  const nameField = useRef(null);

  useEffect(() => {
    if (open) nameField.current?.focus();
  }, [open]);

  function toggle(show) {
    const next = new URLSearchParams(params);
    if (show) next.set("add", "1");
    else next.delete("add");
    setParams(next, { replace: true, preventScrollReset: true });
    setError("");
    setNotice("");
    if (!show) requestAnimationFrame(() => trigger.current?.focus());
  }

  async function create(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (values.password !== values.password_confirmation) {
      setError(t("The passwords do not match.", "كلمتا المرور غير متطابقتين."));
      form.elements.password_confirmation.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const account = await saveAdmin("instructors", null, {
        ...values, name: values.name.trim(), email: values.email.trim(),
      });
      toggle(false);
      setNotice(t(`Instructor account created for ${account.name} (${account.email}).`, `تم إنشاء حساب المدرّس ${account.name} (${account.email}).`));
      onCreated();
    } catch (failure) {
      setError(adminError(failure, t("Unable to create the instructor account. Please try again.", "تعذّر إنشاء حساب المدرّس. حاول مرة أخرى.")));
      const field = Object.keys(failure.response?.data?.errors ?? {})[0];
      if (field) form.elements.namedItem(field)?.focus();
    } finally {
      setBusy(false);
    }
  }

  return <section className="admin-overview-panel admin-instructor-section" aria-labelledby="instructor-section-title">
    <header>
      <h2 id="instructor-section-title">
        {!directory && !open && <UsersRound size={22} aria-hidden="true" />}
        {open ? t("Add instructor", "إضافة مدرّس") : t("Teaching team", "فريق التدريس")}
        {!open && instructorCount != null && <span className="admin-team-count">
          {new Intl.NumberFormat(language).format(instructorCount)}
        </span>}
      </h2>
      <div className="sp-actions">
        {!directory && <Link className="btn btn-outline" to="/admin/instructors">
          {t("View instructors", "عرض المدرّسين")} <ArrowRight size={16} aria-hidden="true" />
        </Link>}
        {!open && <button ref={trigger} type="button" className="btn btn-primary" onClick={() => toggle(true)}>
          <UserPlus size={17} aria-hidden="true" /> {t("Add instructor", "إضافة مدرّس")}
        </button>}
      </div>
    </header>
    {notice && <p className="sp-notice success" role="status">{notice}</p>}
    {open && <form className="sp-form" onSubmit={create} aria-label={t("Create instructor account", "إنشاء حساب مدرّس")}>
      <div className="sp-form-grid">
        <label>{t("Full name", "الاسم الكامل")}<input ref={nameField} name="name" autoComplete="off" required maxLength={100} dir="auto" /></label>
        <label>{t("Email address", "البريد الإلكتروني")}<input name="email" type="email" dir="ltr" autoComplete="off" required maxLength={255} /></label>
        <label>{t("Password", "كلمة المرور")}<input name="password" type="password" autoComplete="new-password" required minLength={8} placeholder={t("At least 8 characters", "٨ أحرف على الأقل")} /></label>
        <label>{t("Confirm password", "تأكيد كلمة المرور")}<input name="password_confirmation" type="password" autoComplete="new-password" required minLength={8} /></label>
      </div>
      {error && <p className="sp-notice error" role="alert">{error}</p>}
      <div className="sp-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? t("Creating…", "جارٍ الإنشاء…") : t("Create instructor", "إنشاء حساب مدرّس")}</button>
        <button className="btn btn-outline" type="button" disabled={busy} onClick={() => toggle(false)}>{t("Cancel", "إلغاء")}</button>
      </div>
    </form>}
  </section>;
}
