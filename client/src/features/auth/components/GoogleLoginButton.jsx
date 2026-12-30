import { useLanguage } from "../../../hooks/useLanguage";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { loginWithGoogle } from "../../services/googleAuthService";
const callbackMessages = {
    account_exists: "An account already uses this email. Sign in with your password.",
    account_unavailable: "This SkillPath account is unavailable. Contact your administrator.",
    cancelled: "Google sign-in was cancelled. Select Continue with Google to restart.",
    provider_unavailable: "SkillPath could not complete sign-in with Google. Try again in a moment.",
    session_expired: "Your Google sign-in session expired. Start again from this tab.",
    sign_in_failed: "Google sign-in could not be completed. Please try again.",
    unverified_google_email: "Verify your email with Google before signing in to SkillPath.",
};

export default function GoogleLoginButton({ intent, returnTo }) {
  const { t } = useLanguage();
    const [params] = useSearchParams();
    const [error, setError] =useState("");
    const googleError = params.get("google_error");
    const callbackError = Object.hasOwn(callbackMessages, googleError) ? callbackMessages[googleError] : "";

    function handleGoogleLogin() {
        try {
            setError("")
            loginWithGoogle(intent, returnTo)
        }catch (err) {
            setError(err.message)
        }
    }

    return (
        <div className="google-login-container">
            <button
                type="button"
                className="google-login-btn"
                onClick={handleGoogleLogin}
            >
                <svg viewBox="0 0 18 18" aria-hidden="true">
                    <path fill="#4285F4" d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.482h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.909c1.702-1.567 2.683-3.875 2.683-6.615Z" />
                    <path fill="#34A853" d="M9 18c2.43 0 4.468-.806 5.957-2.18l-2.909-2.258c-.806.54-1.837.859-3.048.859-2.344 0-4.328-1.583-5.036-3.71H.957v2.332A9 9 0 0 0 9 18Z" />
                    <path fill="#FBBC05" d="M3.964 10.711a5.41 5.41 0 0 1 0-3.422V4.957H.957a9 9 0 0 0 0 8.086Z" />
                    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.581-2.58C13.464.892 11.426 0 9 0A9 9 0 0 0 .957 4.957l3.007 2.332C4.672 5.162 6.656 3.58 9 3.58Z" />
                </svg>
                <span>{t("Continue with Google", "المتابعة باستخدام Google")}</span>
            </button>
            {(error || callbackError) && (
                <p className="google-login-notice" role="status">
                    {error || callbackError}
                </p>
            )}
        </div>
    )
} 
