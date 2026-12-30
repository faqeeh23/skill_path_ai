import { useLanguage } from "../../../hooks/useLanguage.js";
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
  const { t } = useLanguage();
  const resource = useResource("/api/learning-preferences");
  return <div className="student-account">
    <Header title={t("Account settings", "إعدادات الحساب")}>{t("Manage your learning preferences and account.", "إدارة تفضيلات التعلّم والحساب.")}</Header>
    <section aria-labelledby="student-security-title">
      <h2 id="student-security-title" className="student-account-section-title"><Icon icon={faShieldHalved} /> {t("Sign-in and security", "تسجيل الدخول والأمان")}</h2>
      <div className="student-account-grid"><ChangeEmailForm /><ChangePasswordForm /></div>
    </section>
    <ResourceState resource={resource}>{resource.data && <Preferences initial={resource.data} />}</ResourceState>
  </div>;
}

function Preferences({ initial }) {
  const { t } = useLanguage();
  const [form, setForm] = useState(initial);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      await getCsrfCookie(); await api.put("/api/learning-preferences", form);
      setNotice({ message: t("Learning preferences saved.", "حُفظت تفضيلات التعلّم.") });
    } catch (failure) { setNotice({ error: true, message: failure.response?.data?.message ?? t("Unable to save preferences.", "تعذّر حفظ التفضيلات.") }); }
    finally { setBusy(false); }
  }
  return <form className="sp-panel student-account-panel student-account-preferences" onSubmit={save}>
    <h2><Icon icon={faSliders} /> {t("Learning preferences", "تفضيلات التعلّم")}</h2>
    <p>{t("Choose a study target that fits your day.", "حدّد وقتًا للدراسة يناسب يومك.")}</p>
    <div className="student-account-preference-row">
      <label className="sp-check"><input type="checkbox" checked={form.notifications} onChange={e => setForm({ ...form, notifications: e.target.checked })} /> {t("Receive new learning updates in Notifications", "تلقي مستجدات التعلّم في الإشعارات")}</label>
      <label className="student-account-time">{t("Daily study target", "هدف الدراسة اليومي")}<select value={form.minutes} onChange={e => setForm({ ...form, minutes: Number(e.target.value) })}>{[15,20,30,45,60].map(n => <option key={n} value={n}>{n} {t("minutes", "دقيقة")}</option>)}</select></label>
    </div>
    <button className="btn btn-primary" disabled={busy}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save preferences", "حفظ التفضيلات")}</button>
    {notice && <Notice error={notice.error}>{notice.message}</Notice>}
  </form>;
}
