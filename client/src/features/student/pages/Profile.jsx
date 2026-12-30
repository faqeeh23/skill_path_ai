import { useLanguage } from "../../../hooks/useLanguage.js";
import { Header } from "../../../components/ui/SharedUi";
import { Link } from "react-router";
import { useAuth } from "../../../hooks/useAuth";
import ProfileForm from "../components/ProfileForm";
import "../student-account.css";

export default function Profile() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const initials = user.name.trim().split(/\s+/).slice(0, 2)
    .map((part) => Array.from(part)[0]).join("").toUpperCase();

  return (
    <div className="student-account">
      <Header title={t("My profile", "ملفي الشخصي")}>{t("Manage how your name appears in your workspace.", "حدّد كيف يظهر اسمك في مساحة العمل.")}</Header>
      <section className="student-account-identity" aria-label={t("Account details", "تفاصيل الحساب")}>
        <span className="student-account-avatar" aria-hidden="true">{initials}</span>
        <div>
          <h2>{user.name}</h2>
          <dl>
            <dt>{t("Email address", "البريد الإلكتروني")}</dt>
            <dd dir="ltr">{user.email}</dd>
          </dl>
        </div>
        <Link to="/dashboard/settings">{t("Change email in Settings", "تغيير البريد الإلكتروني في الإعدادات")}</Link>
      </section>
      <ProfileForm />
    </div>
  );
}
