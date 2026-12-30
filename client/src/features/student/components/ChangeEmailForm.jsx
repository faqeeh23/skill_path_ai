import { useLanguage } from "../../../hooks/useLanguage.js";
import { faEnvelope } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../../components/ui/SharedUi";
import { useChangeEmailForm } from "../hooks/useChangeEmailForm";

export default function ChangeEmailForm() {
  const { t } = useLanguage();
  const {
    step, password, setPassword, email, setEmail, code, setCode,
    currentEmail, loading, error, message, handleConfirmPassword,
    handleRequestEmailChange, handleVerifyEmail, handleResendCode, resetForm,
  } = useChangeEmailForm();

  return (
    <section className="sp-panel student-account-panel" aria-labelledby="change-email-title">
      <h3 id="change-email-title"><Icon icon={faEnvelope} /> {t("Change email address", "تغيير البريد الإلكتروني")}</h3>
      <p className="student-account-current-email">{t("Current email", "البريد الحالي")} <strong dir="ltr">{currentEmail}</strong></p>
      <ol className="student-account-steps" aria-label={t("Email change steps", "خطوات تغيير البريد الإلكتروني")}>
        {[t("Confirm password", "تأكيد كلمة المرور"), t("New email", "البريد الجديد"), t("Verify code", "التحقق من الرمز")].map((label, index) => (
          <li key={label} aria-current={step === index + 1 ? "step" : undefined}>{label}</li>
        ))}
      </ol>

      {step === 1 && (
        <form key={step} className="sp-form" onSubmit={handleConfirmPassword}>
          <label>
            {t("Confirm your current password", "أكّد كلمة مرورك الحالية")}
            <input type="password" autoComplete="current-password" required
              value={password} onChange={(event) => setPassword(event.target.value)} disabled={loading} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? t("Confirming…", "جارٍ التأكيد…") : t("Continue", "متابعة")}
          </button>
        </form>
      )}

      {step === 2 && (
        <form key={step} className="sp-form" onSubmit={handleRequestEmailChange}>
          <label>
            {t("New email address", "البريد الإلكتروني الجديد")}
            <input dir="ltr" type="email" autoComplete="email" required maxLength={255}
              value={email} onChange={(event) => setEmail(event.target.value)} disabled={loading} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? t("Sending…", "جارٍ الإرسال…") : t("Send verification code", "إرسال رمز التحقق")}
          </button>
        </form>
      )}

      {step === 3 && (
        <form key={step} className="sp-form" onSubmit={handleVerifyEmail}>
          <label>
            {t("Six-digit code sent to", "أُرسل رمز مكوّن من ستة أرقام إلى")} <bdi dir="ltr">{email}</bdi>
            <input dir="ltr" type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}"
              value={code} onChange={(event) => setCode(event.target.value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632)).replace(/[^0-9]/g, "").slice(0, 6))}
              disabled={loading} />
          </label>
          <div className="sp-actions">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {t("Verify and change email", "التحقق وتغيير البريد الإلكتروني")}
            </button>
            <button type="button" className="btn btn-outline" onClick={handleResendCode} disabled={loading}>
              {t("Send a new code", "إرسال رمز جديد")}
            </button>
          </div>
        </form>
      )}

      {step !== 1 && (
        <div className="sp-actions">
          <button type="button" className="btn btn-outline" onClick={resetForm} disabled={loading}>
            {t("Start over", "البدء من جديد")}
          </button>
        </div>
      )}
      {error && <p className="sp-notice error" role="alert">{error}</p>}
      {message && <p className="sp-notice" role="status">{message}</p>}
    </section>
  );
}
