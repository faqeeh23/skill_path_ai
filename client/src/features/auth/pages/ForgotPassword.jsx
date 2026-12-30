import { useLanguage } from "../../../hooks/useLanguage";
import { useState } from "react";
import {Link} from "react-router"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faEnvelope, faPaperPlane, faCircleCheck, faLock } from "@fortawesome/free-solid-svg-icons";
import { requestPasswordReset } from "../../services/authService";
import "../auth-recovery.css";

export default function ForgotPassword() {
  const { t } = useLanguage();
    const [email, setEmail] = useState("")
    const [error, setError] = useState("")
    const [status, setStatus] = useState("idle")
    const [message, setMessage] = useState("")


    async function handleSubmit(e) {
        e.preventDefault();
        if (status === "loading") return;

        setError("");
        setMessage("");
        const normalizedEmail = email.trim();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
          setError("Please enter a valid email address.");
          return;
        }

        try {
            setStatus("loading");
            const result = await requestPasswordReset(normalizedEmail);
            setMessage(t(result.message, "إذا كان لديك حساب فستصلك رسالة لإعادة تعيين كلمة المرور."));
            setStatus("success");
        } catch (err) {
            setError(
                err.response?.data?.errors?.email?.[0] ||
                err.response?.data?.message ||
                "Unable to send reset link. Please try again."
            );
            setStatus("idle");
        }
    }

    return (
    <section className="recovery-page">

      <div className="recovery-card">
        <Link to="/login" className="recovery-back">
          <FontAwesomeIcon icon={faArrowLeft} />
          {t("Back to login", "العودة لتسجيل الدخول")}
        </Link>

        <div className="recovery-icon">
          <FontAwesomeIcon icon={status === "success" ? faCircleCheck : faLock} />
        </div>

        <span className="eyebrow">{t("ACCOUNT RECOVERY", "استرداد الحساب")}</span>
        <h1>{t("Forgot your password?", "نسيت كلمة المرور؟")}</h1>
        <p className="recovery-description">
          {t("Enter your email address and we'll help you reset your password.", "أدخل بريدك الإلكتروني لمساعدتك في إعادة تعيين كلمة المرور.")}
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="recovery-email">{t("Email address", "البريد الإلكتروني")}</label>
          <div className="recovery-input">
            <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" />
            <input
              id="recovery-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => {
                setEmail(e.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "recovery-email-error" : undefined}
            />
          </div>

          {error && (
            <p className="recovery-error" id="recovery-email-error" role="alert">
              {error}
            </p>
          )}

          <button className="recovery-submit" disabled={status === "loading"}>
            <FontAwesomeIcon icon={faPaperPlane} />
            {status === "loading" ? t("Processing...", "جارٍ الإرسال…") : t("Send reset link", "إرسال رابط إعادة التعيين")}
          </button>
        </form>

        {message && (
          <div className="recovery-feedback" role="status">{message}</div>
        )}

        <p className="recovery-footer">
          {t("Remember your password?", "تذكّرت كلمة المرور؟")} <Link to="/login">{t("Log in", "تسجيل الدخول")}</Link>
        </p>
      </div>
    </section>
  );
}



