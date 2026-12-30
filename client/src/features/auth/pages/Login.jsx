import { useLanguage } from "../../../hooks/useLanguage";
import BrandLogo from "../../../components/ui/BrandLogo";
import { useState } from "react";
import { Link, Navigate, parsePath, useLocation } from "react-router";
import { afterSignIn, pathIntent, withPathIntent } from "../pathIntent";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faRoute,
    faChartLine,
    faRobot,
    faArrowRight,
    faCircleExclamation
} from "@fortawesome/free-solid-svg-icons";
import AuthField from "../components/AuthField";
import "../auth.css";
import GoogleLoginButton from "../components/GoogleLoginButton";
import { useAuth } from "../../../hooks/useAuth";

export default function Login() {
  const { t } = useLanguage();
    const { login, user, loading, refreshUser } = useAuth();
    const location = useLocation();
    const intent = pathIntent(location.search) ?? pathIntent(location.state?.from?.search);

    const [isSubmitting, setIsSubmitting] = useState(false);

    const [form, setForm] = useState({ email: "", password: "" });
    const [errors, setErrors] = useState({});
    const [rememberMe, setRememberMe] = useState(false);
    const retryPath = new URLSearchParams(location.search).get("return_to");
    const from = location.state?.from ?? (retryPath ? parsePath(retryPath) : null);
    const returningTo = afterSignIn("student", from, intent);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm(prev => ({ ...prev, [name]: value }));
        setErrors(prev => ({ ...prev, [name]: "", general: "" }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (isSubmitting || loading || user) return;

        const nextErrors = {};

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
            nextErrors.email = t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صالحًا.");
        }

        if (!form.password) {
            nextErrors.password = t("Password is required.", "كلمة المرور مطلوبة.");
        }

        setErrors(nextErrors);

        const firstInvalid = Object.keys(nextErrors)[0];
        if (firstInvalid) {
            event.currentTarget.elements.namedItem(firstInvalid)?.focus();
            return;
        }

        setIsSubmitting(true);

        try {

            const user = await login({
                email: form.email.trim(),
                password: form.password,
                remember: rememberMe
            });

            if (!user) {
                setErrors({
                    general: "Unable to verify your session."
                });
                return;
            }
        } catch (error) {

            const status = error.response?.status;
            const data = error.response?.data;

            if (status === 422 && data?.errors) {

                const serverErrors = {};

                Object.entries(data.errors).forEach(([field, messages]) => {
                    serverErrors[field] = messages[0];
                });

                setErrors(serverErrors);

            } else if (status === 409) {
                const currentUser = await refreshUser().catch(() => null);
                if (!currentUser) {
                    setErrors({ general: "Unable to restore your session. Reload the page and try again." });
                }
            } else if (status === 419) {

                setErrors({
                    general: t("Your session has expired. Please try again.", "انتهت الجلسة. حاول مرة أخرى.")
                });

            } else if (status === 429) {

                setErrors({
                    general: t("Too many login attempts. Please try again later.", "محاولات كثيرة. حاول لاحقًا.")
                });

            } else if (status === 401) {

                setErrors({
                    general: t("Invalid email or password.", "البريد الإلكتروني أو كلمة المرور غير صحيحة.")
                });

            } else {

                setErrors({
                    general: t("Unable to log in. Please try again.", "تعذّر تسجيل الدخول. حاول مجددًا.")
                });
            }

        } finally {
            setIsSubmitting(false);
        }
    }

    if (user) {
        if (!user.email_verified_at) {
            return <Navigate to={withPathIntent("/verify-email", intent)} state={{ from }} replace />;
        }
        return <Navigate to={afterSignIn(user.role, from, intent)} replace />;
    }

    return (
        <section className="auth-page login-page">
            <div className="auth-panel">
                <div className="auth-intro">
                    <p className="login-welcome">{t("Pick up where you left off.", "تابع من حيث توقفت.")}</p>
                    <div className="auth-highlights">
                        <span>
                            <span className="highlight-badge">
                                <FontAwesomeIcon icon={faRoute} />
                            </span>
                            {t("Resume your last lesson", "أكمل درسك الأخير")}
                        </span>
                        <span>
                            <span className="highlight-badge">
                                <FontAwesomeIcon icon={faChartLine} />
                            </span>
                            {t("Check your skills with quizzes", "قيّم مهاراتك بالاختبارات")}
                        </span>
                        <span>
                            <span className="highlight-badge">
                                <FontAwesomeIcon icon={faRobot} />
                            </span>
                            {t("Ask the AI tutor about a lesson", "اسأل المدرّس الذكي عن درس")}
                        </span>
                    </div>
                </div>

                <div className="auth-form-card">
                    <div className="auth-brand" aria-label="SkillPath AI brand logo">
                        <BrandLogo className="auth-brand-logo" />
                    </div>
                    <h1>{t("Log in", "تسجيل الدخول")}</h1>
                    {returningTo.startsWith("/dashboard/lessons/") && <p>{t("Log in to open your lesson.", "سجّل الدخول لفتح الدرس.")}</p>}
                    {returningTo.startsWith("/dashboard/assessment") && <p>{t("Log in to return to your quizzes.", "سجّل الدخول للعودة إلى اختباراتك.")}</p>}
                    <GoogleLoginButton intent={intent} returnTo={returningTo} />
                    <div className="auth-divider">{t("or use email", "أو استخدم البريد الإلكتروني")}</div>
                    <form onSubmit={handleSubmit} noValidate>
                        <AuthField
                            label={t("Email address", "البريد الإلكتروني")}
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            error={errors.email}
                            autoComplete="email"
                            placeholder="you@example.com"
                        />
                        <AuthField
                            label={t("Password", "كلمة المرور")}
                            name="password"
                            type="password"
                            value={form.password}
                            onChange={handleChange}
                            error={errors.password}
                            autoComplete="current-password"
                            placeholder={t("Enter your password", "أدخل كلمة المرور")}
                        />

                        <div className="auth-options">
                            <label className="auth-checkbox">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={e => setRememberMe(e.target.checked)}
                                />
                                <span>{t("Remember me", "تذكّرني")}</span>
                            </label>
                            <Link to="/forgot-password" className="auth-pending-link">
                                {t("Forgot password?", "نسيت كلمة المرور؟")}
                            </Link>
                        </div>
                        {errors.general && (
                            <p className="auth-error" role="alert">
                            
                                <FontAwesomeIcon
                                    icon={faCircleExclamation}
                                    className="auth-error-icon"
                                    aria-hidden="true"
                                />

                                <span>{errors.general}</span>
                        
                            </p>
                        )}
                        <button
                            type="submit"
                            className="auth-submit"
                            disabled={isSubmitting || loading}
                            aria-busy={isSubmitting}
                        >
                            <span>
                                {isSubmitting ? t("Logging in...", "جارٍ تسجيل الدخول…") : t("Log in", "تسجيل الدخول")}
                            </span>

                            <FontAwesomeIcon
                                icon={faArrowRight}
                                aria-hidden="true"
                            />
                        </button>

                    </form>

                    <p className="auth-switch">
                        {t("New to SkillPath AI?", "جديد في SkillPath AI؟")}{" "}
                        <Link to={withPathIntent("/register", intent)}>
                            <span>{t("Create an account", "أنشئ حسابًا")}</span>
                            <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                        </Link>
                    </p>
                </div>
            </div>
        </section>
    );
}
