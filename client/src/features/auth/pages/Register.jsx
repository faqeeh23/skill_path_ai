import { useLanguage } from "../../../hooks/useLanguage";
import BrandLogo from "../../../components/ui/BrandLogo";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { afterSignIn, pathIntent, withPathIntent } from "../pathIntent";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faRocket,
  faSliders,
  faRoute,
  faRobot,
  faArrowRight,
  faCircleInfo,
  faCircleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import GoogleLoginButton from "../components/GoogleLoginButton";
import AuthField from "../components/AuthField";
import "../auth.css";
import { useAuth } from "../../../hooks/useAuth";
const initialForm = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

function validateRegistration(form, t) {
  const errors = {};

  if (form.name.trim().length < 2) {
    errors.name = t("Name must be at least 2 characters.", "أدخل اسمًا من حرفين على الأقل.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صالحًا.");
  }

  if (form.password.length < 8) {
    errors.password = t("Password must be at least 8 characters.", "أدخل كلمة مرور من ثمانية أحرف على الأقل.");
  }
  if (!form.confirmPassword) {
    errors.confirmPassword = t("Please confirm your password.", "أكّد كلمة المرور.");
  } else if (form.confirmPassword !== form.password) {
    errors.confirmPassword = t("Passwords do not match.", "كلمتا المرور غير متطابقتين.");
  }
  return errors;
}

export default function Register() {
  const { t } = useLanguage();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [notice, setNotice] = useState("");
  const { register, user, loading } = useAuth();
  const navigate = useNavigate();
  const intent = pathIntent(useLocation().search);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setNotice("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting || loading || user) return;

    setNotice("");

    const nextErrors = validateRegistration(form, t);

    if (!acceptedTerms) {
      nextErrors.terms =
        t("Please confirm that you understand the learning service information.", "يرجى تأكيد فهم معلومات الخدمة التعليمية.");
    }

    setErrors(nextErrors);

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.confirmPassword,
      });

      if (!user) {
        setErrors({
          general:
            "Account created, but authentication could not be confirmed.",
        });

        return;
      }

      navigate(withPathIntent("/verify-email", intent), { replace: true });
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;


      if (status === 422 && data?.errors) {
        const serverErrors = {};

        Object.entries(data.errors).forEach(([field, messages]) => {
          const fieldName =
            field === "password_confirmation" ? "confirmPassword" : field;

          serverErrors[fieldName] = messages[0];
        });

        setErrors(serverErrors);
      } else if (status === 419) {
        setErrors({
          general: t("Your session has expired. Please try again.", "انتهت صلاحية الجلسة. حاول مرة أخرى."),
        });
      } else {
        setErrors({
          general: t("Unable to create your account. Please try again.", "تعذّر إنشاء الحساب. حاول مرة أخرى."),
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (user && !isSubmitting) return <Navigate to={user.email_verified_at ? afterSignIn(user.role, null, intent) : withPathIntent("/verify-email", intent)} replace />;

  return (
    <section className="auth-page register-page">

      <div className="auth-panel">
        <div className="auth-intro">
          <div
            className="auth-brand register-brand"
            aria-label="SkillPath AI brand logo"
          >
            <BrandLogo className="auth-brand-logo" />
          </div>
          <span className="eyebrow">
            <FontAwesomeIcon icon={faRocket} className="eyebrow-icon" />
            {t("START YOUR JOURNEY", "ابدأ رحلتك")}
          </span>
          <h1>{t("Build your future with SkillPath AI", "ابنِ مستقبلك مع SkillPath AI")}</h1>
          <p>
            {t("Discover your strengths, follow personalized paths, and learn with intelligent guidance.", "اكتشف نقاط قوتك وتعلّم ضمن مسار يناسب احتياجاتك بمساعدة المدرّس الذكي.")}
          </p>
          <div className="auth-highlights">
            <span>
              <span className="highlight-badge">
                <FontAwesomeIcon icon={faSliders} />
              </span>
              {t("Adaptive skill assessment", "تقييم تكيّفي للمهارات")}
            </span>
            <span>
              <span className="highlight-badge">
                <FontAwesomeIcon icon={faRoute} />
              </span>
              {t("Personalized learning journeys", "مسارات تعليمية مخصّصة")}
            </span>
            <span>
              <span className="highlight-badge">
                <FontAwesomeIcon icon={faRobot} />
              </span>
              {t("Contextual AI tutor", "مدرّس ذكي يفهم محتوى درسك")}
            </span>
          </div>
        </div>
        <div className="auth-form-card">
          <span className="auth-kicker">
            <FontAwesomeIcon icon={faRocket} className="eyebrow-icon" />
            {t("GET STARTED", "ابدأ الآن")}
          </span>
          <h2>{t("Create your account", "أنشئ حسابك")}</h2>
          <p>
            {t("Verify your email to continue setting up your learning path.", "أكّد بريدك الإلكتروني لمتابعة إعداد مسارك التعليمي.")}
          </p>
          {intent && <p>Your selected learning path will be ready to review after you sign up.</p>}
          <GoogleLoginButton intent={intent} />
          <form onSubmit={handleSubmit} noValidate className="register-form">
            <div className="register-form-grid">
              <AuthField
                label={t("Full name", "الاسم الكامل")}
                name="name"
                value={form.name}
                onChange={handleChange}
                error={errors.name}
                autoComplete="name"
                placeholder={t("Your full name", "اسمك الكامل")}
              />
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
                autoComplete="new-password"
                placeholder={t("Minimum 8 characters", "ثمانية أحرف على الأقل")}
              />
              <AuthField
                label={t("Confirm password", "تأكيد كلمة المرور")}
                name="confirmPassword"
                type="password"
                value={form.confirmPassword}
                onChange={handleChange}
                error={errors.confirmPassword}
                autoComplete="new-password"
                placeholder={t("Repeat your password", "أعد إدخال كلمة المرور")}
              />
            </div>

            <label className="auth-checkbox register-checkbox">
              <input
                type="checkbox"
                name="terms"
                aria-invalid={Boolean(errors.terms)}
                aria-describedby={errors.terms ? "terms-error" : undefined}
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  setErrors((prev) => ({ ...prev, terms: "" }));
                }}
              />
              <span>
                {t("I understand that AI supports learning and idea approval is not code evaluation. Read", "أفهم أن الذكاء الاصطناعي يساعدني على التعلّم، وأن قبول الفكرة لا يعني تقييم الكود. اطّلع على")}{" "}
                <Link to="/service-information" target="_blank" rel="noopener">
                  {t("service information", "معلومات الخدمة")}
                </Link>{" "}
                {t("and", "و")}{" "}
                <Link to="/privacy-information" target="_blank" rel="noopener">
                  {t("privacy information", "معلومات الخصوصية")}
                </Link>
                .
              </span>
            </label>
            {errors.terms && (
              <p className="auth-error" id="terms-error" role="alert">
                <FontAwesomeIcon
                  icon={faCircleExclamation}
                  className="auth-error-icon"
                  aria-hidden="true"
                />
                <span>{errors.terms}</span>
              </p>
            )}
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
              disabled={isSubmitting || loading || !!user}
            >
              {isSubmitting ? t("Creating your account…", "جارٍ إنشاء الحساب…") : t("Create my account", "إنشاء حسابي")}
            </button>

            {notice && (
              <p className="auth-notice" role="status">
                <FontAwesomeIcon
                  icon={faCircleInfo}
                  className="notice-icon"
                  aria-hidden="true"
                />
                <span>{notice}</span>
              </p>
            )}
          </form>
          <p className="auth-switch">
            {t("Already have an account?", "لديك حساب؟")}{" "}
            <Link to={withPathIntent("/login", intent)}>
              <span>{t("Log in", "تسجيل الدخول")}</span>
              <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
