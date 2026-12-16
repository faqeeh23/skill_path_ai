import BrandLogo from "../../../components/ui/BrandLogo";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { pathIntent, withPathIntent } from "../pathIntent";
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

function validateRegistration(form) {
  const errors = {};

  if (form.name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (form.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  if (!form.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (form.confirmPassword !== form.password) {
    errors.confirmPassword = "Passwords do not match.";
  }
  return errors;
}

export default function Register() {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [notice, setNotice] = useState("");
  const { register } = useAuth();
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

    if (isSubmitting) return;

    setNotice("");

    const nextErrors = validateRegistration(form);

    if (!acceptedTerms) {
      nextErrors.terms =
        "Please confirm that you understand the learning service information.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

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

      console.error("Registration failed:", status);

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
          general: "Your session has expired. Please try again.",
        });
      } else {
        setErrors({
          general: "Unable to create your account. Please try again.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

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
            START YOUR JOURNEY
          </span>
          <h1>Build your future with SkillPath AI</h1>
          <p>
            Discover your strengths, follow personalized paths, and learn with
            intelligent guidance.
          </p>
          <div className="auth-highlights">
            <span>
              <span className="highlight-badge">
                <FontAwesomeIcon icon={faSliders} />
              </span>
              Adaptive skill assessment
            </span>
            <span>
              <span className="highlight-badge">
                <FontAwesomeIcon icon={faRoute} />
              </span>
              Personalized learning journeys
            </span>
            <span>
              <span className="highlight-badge">
                <FontAwesomeIcon icon={faRobot} />
              </span>
              Contextual AI tutor
            </span>
          </div>
        </div>
        <div className="auth-form-card">
          <span className="auth-kicker">
            <FontAwesomeIcon icon={faRocket} className="eyebrow-icon" />
            GET STARTED
          </span>
          <h2>Create your account</h2>
          <p>
            Verify your email, then choose a card-free trial or SkillPath Pro
            before opening your dashboard.
          </p>
          {intent && <p>Your selected learning path will be ready to review after you sign up.</p>}
          <GoogleLoginButton intent={intent} />
          <form onSubmit={handleSubmit} noValidate className="register-form">
            <div className="register-form-grid">
              <AuthField
                label="Full name"
                name="name"
                value={form.name}
                onChange={handleChange}
                error={errors.name}
                autoComplete="name"
                placeholder="Your full name"
              />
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
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
              />
              <AuthField
                label="Confirm password"
                name="confirmPassword"
                type="password"
                value={form.confirmPassword}
                onChange={handleChange}
                error={errors.confirmPassword}
                autoComplete="new-password"
                placeholder="Repeat your password"
              />
            </div>

            <label className="auth-checkbox register-checkbox">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
              />
              <span>
                I understand that AI supports learning and idea approval is not
                code evaluation. Read{" "}
                <Link to="/service-information" target="_blank" rel="noopener">
                  service information
                </Link>{" "}
                and{" "}
                <Link to="/privacy-information" target="_blank" rel="noopener">
                  privacy information
                </Link>
                .
              </span>
            </label>
            {errors.terms && (
              <p className="auth-error">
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
              disabled={isSubmitting}
            >
              {isSubmitting ? "Creating your account…" : "Create my account"}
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
            Already have an account?{" "}
            <Link to={withPathIntent("/login", intent)}>
              <span>Log in</span>
              <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
