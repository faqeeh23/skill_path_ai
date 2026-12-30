import { useLanguage } from "../../../hooks/useLanguage";

import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLock, faKey, faCircleCheck, faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { resetPassword } from "../../services/authService";
import "../auth-recovery.css";

export default function ResetPassword() {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const token = params.get("token");
  const email = params.get("email");

  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle");

  const hasValidParams = Boolean(token && email);

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!hasValidParams || status === "loading") return;

    setError("");

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setStatus("loading");
      await resetPassword({
        token,
        email,
        password: form.password,
        password_confirmation: form.confirmPassword
      });

      setStatus("success");
      setForm({ password: "", confirmPassword: "" });
    } catch (err) {
      setError(
        err.response?.data?.errors?.password?.[0] ||
        err.response?.data?.errors?.email?.[0] ||
        err.response?.data?.errors?.token?.[0] ||
        err.response?.data?.message ||
        "Unable to reset password. Please try again."
      );
      setStatus("idle");
    }
  }

  return (
    <section className="recovery-page">
      <div className="recovery-card">
        <Link to="/login" className="recovery-back">
          <FontAwesomeIcon icon={faArrowLeft} /> Back to login
        </Link>

        <div className="recovery-icon">
          <FontAwesomeIcon icon={status === "success" ? faCircleCheck : faKey} />
        </div>

        {status === "success" ? (
          <div className="recovery-completed">
            <h1>{t("Password updated", "تم تحديث كلمة المرور")}</h1>
            <p>{t("Your password has been changed successfully.", "تم تغيير كلمة المرور بنجاح.")}</p>
            <Link className="recovery-submit recovery-link-btn" to="/login">
              {t("Continue to login", "متابعة تسجيل الدخول")}
            </Link>
          </div>
        ) : (
          <>
            <span className="eyebrow">{t("SECURE YOUR ACCOUNT", "أمان الحساب")}</span>
            <h1>{t("Reset your password", "أعد تعيين كلمة المرور")}</h1>
            <p className="recovery-description">
              {t("Choose a strong password to protect your SkillPath AI account.", "اختر كلمة مرور قوية لحماية حسابك.")}
            </p>

            {!hasValidParams ? (
              <div className="recovery-feedback">
                {t("This reset link is incomplete. Please request a new link.", "الرابط غير مكتمل. اطلب رابطًا جديدًا.")}
                <Link to="/forgot-password"> {t("Request reset", "طلب إعادة التعيين")}</Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <label htmlFor="new-password">{t("New password", "كلمة المرور الجديدة")}</label>
                <div className="recovery-input">
                  <FontAwesomeIcon icon={faLock} aria-hidden="true" />
                  <input id="new-password" name="password" type="password"
                    autoComplete="new-password" minLength={8} required
                    value={form.password} onChange={handleChange}
                    placeholder={t("Minimum 8 characters", "ثمانية أحرف على الأقل")} />
                </div>

                <label htmlFor="confirm-new-password">{t("Confirm password", "تأكيد كلمة المرور")}</label>
                <div className="recovery-input">
                  <FontAwesomeIcon icon={faLock} aria-hidden="true" />
                  <input id="confirm-new-password" name="confirmPassword"
                    type="password" autoComplete="new-password" required
                    value={form.confirmPassword} onChange={handleChange}
                    placeholder={t("Repeat your new password", "أعد إدخال كلمة المرور الجديدة")} />
                </div>

                {error && <p className="recovery-error" role="alert">{error}</p>}

                <button className="recovery-submit" disabled={status === "loading"}>
                  {status === "loading" ? t("Updating...", "جارٍ التحديث…") : t("Reset password", "إعادة تعيين كلمة المرور")}
                </button>
              </form>
            )}

          </>
        )}
      </div>
    </section>
  );
}
