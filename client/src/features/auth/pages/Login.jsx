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
            nextErrors.email = "Enter a valid email address.";
        }

        if (!form.password) {
            nextErrors.password = "Password is required.";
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
                    general: "Your session has expired. Please try again."
                });

            } else if (status === 429) {

                setErrors({
                    general: "Too many login attempts. Please try again later."
                });

            } else if (status === 401) {

                setErrors({
                    general: "Invalid email or password."
                });

            } else {

                setErrors({
                    general: "Unable to log in. Please try again."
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
                    <p className="login-welcome">Pick up where you left off.</p>
                    <div className="auth-highlights">
                        <span>
                            <span className="highlight-badge">
                                <FontAwesomeIcon icon={faRoute} />
                            </span>
                            Resume your last lesson
                        </span>
                        <span>
                            <span className="highlight-badge">
                                <FontAwesomeIcon icon={faChartLine} />
                            </span>
                            Check your skills with quizzes
                        </span>
                        <span>
                            <span className="highlight-badge">
                                <FontAwesomeIcon icon={faRobot} />
                            </span>
                            Ask the AI tutor about a lesson
                        </span>
                    </div>
                </div>

                <div className="auth-form-card">
                    <div className="auth-brand" aria-label="SkillPath AI brand logo">
                        <BrandLogo className="auth-brand-logo" />
                    </div>
                    <h1>Log in</h1>
                    {returningTo.startsWith("/dashboard/lessons/") && <p>Log in to open your lesson.</p>}
                    {returningTo.startsWith("/dashboard/assessment") && <p>Log in to return to your quizzes.</p>}
                    <GoogleLoginButton intent={intent} returnTo={returningTo} />
                    <div className="auth-divider">or use email</div>
                    <form onSubmit={handleSubmit} noValidate>
                        <AuthField
                            label="Email address"
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            error={errors.email}
                            autoComplete="email"
                            placeholder="you@example.com"
                        />
                        <AuthField
                            label="Password"
                            name="password"
                            type="password"
                            value={form.password}
                            onChange={handleChange}
                            error={errors.password}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                        />

                        <div className="auth-options">
                            <label className="auth-checkbox">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={e => setRememberMe(e.target.checked)}
                                />
                                <span>Remember me</span>
                            </label>
                            <Link to="/forgot-password" className="auth-pending-link">
                                Forgot password?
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
                                {isSubmitting ? "Logging in..." : "Log in"}
                            </span>

                            <FontAwesomeIcon
                                icon={faArrowRight}
                                aria-hidden="true"
                            />
                        </button>

                    </form>

                    <p className="auth-switch">
                        New to SkillPath AI?{" "}
                        <Link to={withPathIntent("/register", intent)}>
                            <span>Create an account</span>
                            <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                        </Link>
                    </p>
                </div>
            </div>
        </section>
    );
}
