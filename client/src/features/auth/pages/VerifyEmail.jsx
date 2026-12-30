import { useLanguage } from "../../../hooks/useLanguage";
import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { afterSignIn, pathIntent } from "../pathIntent";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEnvelopeOpenText, faKey } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../../../hooks/useAuth";
import { resendVerificationEmail, verifyEmailCode } from "../../services/authService";
import "../auth-recovery.css";

function getRequestError(error, action, t) {
  const { status, data } = error.response ?? {};
  if (status === 401 || status === 419) return t("Your session expired. Sign in again.", "انتهت جلستك. سجّل الدخول مجددًا.");
  if (status === 422) return t(data?.errors?.code?.[0] ?? "Enter a valid six-digit code.", "الرمز غير صحيح أو انتهت صلاحيته.");
  if (status === 429) {
    return data?.message === "Too many attempts. Request a new code."
      ? t(data.message, "محاولات كثيرة. اطلب رمزًا جديدًا.")
      : t("Please wait before trying again.", "انتظر قليلًا قبل المحاولة مجددًا.");
  }
  return action === "send" ? t("Couldn’t send a new code. Try again.", "تعذّر إرسال رمز جديد. حاول مجددًا.") : t("Couldn’t verify your email. Try again.", "تعذّر التحقق من بريدك. حاول مجددًا.");
}

export default function VerifyEmail() {
  const { t } = useLanguage();
  const { user, loading, error: sessionError, refreshUser } = useAuth();
  const location = useLocation();
  const intent = pathIntent(location.search);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [codeError, setCodeError] = useState("");

  async function handleVerify(event) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setNotice("");
    if (!/^[0-9]{6}$/.test(code)) {
      setCodeError(t("Enter the six-digit code from your email.", "أدخل الرمز المكوّن من ستة أرقام الذي وصلك بالبريد."));
      return;
    }

    setCodeError("");
    setPending("verify");
    try {
      await verifyEmailCode(code);
      await refreshUser();
    } catch (err) {
      const message = getRequestError(err, "verify", t);
      if (err.response?.status === 422) setCodeError(message);
      else setError(message);
    } finally {
      setPending(null);
    }
  }

  async function handleResend() {
    if (pending) return;
    setPending("send");
    setError("");
    setCodeError("");
    setNotice("");
    try {
      await resendVerificationEmail();
      setCode("");
      setNotice(t("A new code was sent. Use the most recent email.", "أرسلنا رمزًا جديدًا. استخدم الرمز في أحدث رسالة."));
    } catch (err) {
      setError(getRequestError(err, "send", t));
    } finally {
      setPending(null);
    }
  }

  if (user?.email_verified_at) return <Navigate to={afterSignIn(user.role, location.state?.from, intent)} replace />;

  return (
    <section className="recovery-page">
      <div className="recovery-card verification-card">
        <div className="recovery-icon">
          <FontAwesomeIcon icon={faEnvelopeOpenText} aria-hidden="true" />
        </div>
        <h1>{t("Verify your email", "تأكيد بريدك الإلكتروني")}</h1>
        {loading ? (
          <p role="status">{t("Checking your session…", "جارٍ التحقق من الجلسة…")}</p>
        ) : user ? (
          <>
            <p className="recovery-description">
              {t("Enter the six-digit code sent to", "أدخل الرمز المكوّن من ستة أرقام المرسل إلى")} <bdi>{user.email}</bdi>.
            </p>
            <form onSubmit={handleVerify} noValidate>
              <label htmlFor="email-verification-code">{t("Verification code", "رمز التحقق")}</label>
              <div className="recovery-input">
                <FontAwesomeIcon icon={faKey} aria-hidden="true" />
                <input
                  id="email-verification-code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632)).replace(/[^0-9]/g, "").slice(0, 6));
                    setCodeError("");
                  }}
                  aria-invalid={Boolean(codeError)}
                  aria-describedby={codeError ? "verification-code-error" : undefined}
                  disabled={Boolean(pending)}
                />
              </div>
              {codeError && <p className="recovery-error" id="verification-code-error" role="alert">{codeError}</p>}
              <button className="recovery-submit" type="submit" disabled={Boolean(pending)}>
                {pending === "verify" ? t("Verifying…", "جارٍ التحقق…") : t("Verify email", "تأكيد البريد الإلكتروني")}
              </button>
            </form>
            <button className="recovery-submit verification-resend" type="button" onClick={handleResend} disabled={Boolean(pending)}>
              {pending === "send" ? t("Sending…", "جارٍ الإرسال…") : t("Send a new code", "إرسال رمز جديد")}
            </button>
            {notice && <div className="recovery-feedback" role="status">{notice}</div>}
            {error && <p className="recovery-error" role="alert">{error}</p>}
          </>
        ) : (
          <p className="recovery-description" role={sessionError ? "alert" : undefined}>
            {sessionError ? t("Couldn’t check your session. Sign in again to continue.", "تعذّر التحقق من الجلسة. سجّل الدخول للمتابعة.") : t("Sign in to verify your email address.", "سجّل الدخول لتأكيد بريدك الإلكتروني.")}
          </p>
        )}
        <p className="recovery-footer"><Link to="/login">{t("Back to login", "العودة لتسجيل الدخول")}</Link></p>
      </div>
    </section>
  );
}
