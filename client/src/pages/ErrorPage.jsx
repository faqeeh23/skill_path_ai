import { useLanguage } from "../hooks/useLanguage";
import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import "./error-page.css";

const errors = (t) => ({
  401: {
    title: t("Sign in required", "يلزم تسجيل الدخول"),
    description: t("Sign in to access this part of SkillPath AI.", "سجّل الدخول للوصول إلى هذا القسم من SkillPath AI."),
  },
  403: {
    title: t("Access denied", "الوصول مرفوض"),
    description: t("Your account doesn’t have permission to open this page.", "لا يملك حسابك صلاحية فتح هذه الصفحة."),
  },
  404: {
    title: t("Page not found", "الصفحة غير موجودة"),
    description: t("This page may have moved. Check the address or return to a page you can access.", "تحقّق من العنوان أو ارجع إلى صفحة متاحة لك."),
  },
  session: {
    title: t("Couldn’t verify your session", "تعذّر التحقق من جلستك"),
    description: t("Try loading this page again.", "حاول تحميل هذه الصفحة مجددًا."),
  },
});

const workspaceByRole = { student: "/dashboard", instructor: "/instructor", admin: "/admin" };

export default function ErrorPage({ status = 404 }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { title, description } = errors(t)[status];
  const workspace = workspaceByRole[user?.role];

  return (
    <section className="app-error-page" aria-labelledby="app-error-title">
      {status !== "session" && <p className="app-error-code">{t("Error", "خطأ")} {status}</p>}
      <h1 id="app-error-title">{title}</h1>
      <p className="app-error-description">{description}</p>
      <div className="app-error-actions">
        {status === "session" ? (
          <button type="button" onClick={() => window.location.reload()}>{t("Try again", "حاول مجددًا")}</button>
        ) : status === 401 ? (
          <Link to="/login">{t("Sign in", "تسجيل الدخول")}</Link>
        ) : workspace ? (
          <Link to={workspace}>{t("Go to my dashboard", "العودة إلى لوحة التحكم")}</Link>
        ) : null}
        <Link to="/" className="app-error-home">{t("Back to home", "العودة إلى الرئيسية")}</Link>
      </div>
    </section>
  );
}
