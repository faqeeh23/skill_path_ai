import { useState } from "react";
import { faShieldHalved, faSliders } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon, Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import ChangePasswordForm from "../components/ChangePasswordForm";
import ChangeEmailForm from "../components/ChangeEmailForm";
import "../student-account.css";

export default function Settings() {
  const resource = useResource("/api/learning-preferences");
  return <div className="student-account">
    <Header title="Account settings">Manage your learning preferences and account.</Header>
    <section aria-labelledby="student-security-title">
      <h2 id="student-security-title" className="student-account-section-title"><Icon icon={faShieldHalved} /> Sign-in and security</h2>
      <div className="student-account-grid"><ChangeEmailForm /><ChangePasswordForm /></div>
    </section>
    <ResourceState resource={resource}>{resource.data && <Preferences initial={resource.data} />}</ResourceState>
  </div>;
}

function Preferences({ initial }) {
  const [form, setForm] = useState(initial);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      await getCsrfCookie(); await api.put("/api/learning-preferences", form);
      setNotice({ message: "Learning preferences saved." });
    } catch (failure) { setNotice({ error: true, message: failure.response?.data?.message ?? "Unable to save preferences." }); }
    finally { setBusy(false); }
  }
  return <form className="sp-panel student-account-panel student-account-preferences" onSubmit={save}>
    <h2><Icon icon={faSliders} /> Learning preferences</h2>
    <p>Choose a study target that fits your day.</p>
    <div className="student-account-preference-row">
      <label className="sp-check"><input type="checkbox" checked={form.notifications} onChange={e => setForm({ ...form, notifications: e.target.checked })} /> Receive new learning updates in Notifications</label>
      <label className="student-account-time">Daily study target<select value={form.minutes} onChange={e => setForm({ ...form, minutes: Number(e.target.value) })}>{[15,20,30,45,60].map(n => <option key={n} value={n}>{n} minutes</option>)}</select></label>
    </div>
    <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save preferences"}</button>
    {notice && <Notice error={notice.error}>{notice.message}</Notice>}
  </form>;
}
