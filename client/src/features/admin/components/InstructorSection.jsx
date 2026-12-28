import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { UserPlus } from "lucide-react";
import { adminError, saveAdmin } from "../services/adminService";

export default function InstructorSection({ onCreated, directory = false }) {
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
      setError("The passwords do not match.");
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
      setNotice(`Instructor account created for ${account.name} (${account.email}).`);
      onCreated();
    } catch (failure) {
      setError(adminError(failure, "Unable to create the instructor account. Please try again."));
      const field = Object.keys(failure.response?.data?.errors ?? {})[0];
      if (field) form.elements.namedItem(field)?.focus();
    } finally {
      setBusy(false);
    }
  }

  return <section className="admin-overview-panel admin-instructor-section" aria-labelledby="instructor-section-title">
    <header>
      <h2 id="instructor-section-title">{open ? "Add instructor" : "Teaching team"}</h2>
      <div className="sp-actions">
        {!directory && <Link to="/admin/instructors">View instructors</Link>}
        {!open && <button ref={trigger} type="button" className="btn btn-primary" onClick={() => toggle(true)}>
          <UserPlus size={17} aria-hidden="true" /> Add instructor
        </button>}
      </div>
    </header>
    {notice && <p className="sp-notice success" role="status">{notice}</p>}
    {open && <form className="sp-form" onSubmit={create} aria-label="Create instructor account">
      <div className="sp-form-grid">
        <label>Full name<input ref={nameField} name="name" autoComplete="off" required maxLength={100} dir="auto" /></label>
        <label>Email address<input name="email" type="email" autoComplete="off" required maxLength={255} /></label>
        <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={8} placeholder="At least 8 characters" /></label>
        <label>Confirm password<input name="password_confirmation" type="password" autoComplete="new-password" required minLength={8} /></label>
      </div>
      {error && <p className="sp-notice error" role="alert">{error}</p>}
      <div className="sp-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Creating…" : "Create instructor"}</button>
        <button className="btn btn-outline" type="button" disabled={busy} onClick={() => toggle(false)}>Cancel</button>
      </div>
    </form>}
  </section>;
}
