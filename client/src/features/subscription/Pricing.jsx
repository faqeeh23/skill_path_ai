import { useState } from "react";
import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCheck, faRoute } from "@fortawesome/free-solid-svg-icons";
import { subscriptionConfig } from "./plans";
import "../../styles/PublicPages.css";
const plans = [{id: "trial", name: "Free trial"}, {id: "pro", name: "Pro"}];
export default function Pricing() {
  const [billing, setBilling] = useState("monthly");
  const prices = subscriptionConfig.prices;
  const saving = Math.round((1 - prices.yearly / (prices.monthly * 12)) * 100);
  const money = (value) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: subscriptionConfig.currency,
    }).format(value);
  const features = [
    "Personalized learning paths",
    "Skill assessments and checkpoints",
    "Lesson-aware learning tutor",
    "Progress and skill tracking",
    "Lessons, practice and projects",
  ];
  return (
    <div className="pp-pricing">
      <header className="pp-heading">
        <span>Invest in your next chapter</span>
        <h1>
          A clear path.
          <br />A plan that fits.
        </h1>
        <p>
          Start with time to explore. Continue with a plan that keeps your
          learning moving forward.
        </p>
      </header>
      <div className="pp-billing" role="group" aria-label="Billing period">
        {["monthly", "yearly"].map((value) => (
          <button
            key={value}
            aria-pressed={billing === value}
            onClick={() => setBilling(value)}
          >
            {value === "monthly" ? "Monthly" : "Yearly"}
            {value === "yearly" && <span>Save {saving}%</span>}
          </button>
        ))}
      </div>
      <div className="pp-plans">
        {plans.map((plan) => {
          const trial = plan.id === "trial";
          return (
            <section
              key={plan.id}
              className={"pp-plan " + (!trial ? "pp-pro" : "")}
              aria-labelledby={"plan-" + plan.id}
            >
              <div className="pp-plan-top">
                <span>
                  {trial ? "Find your starting point" : "Keep your momentum"}
                </span>
                {!trial && (
                  <span className="pp-plan-badge">For your next step</span>
                )}
              </div>
              <h2 id={"plan-" + plan.id}>{plan.name}</h2>
              <p className="pp-plan-intro">
                {trial
                  ? "Take your first step and find the learning path that fits you."
                  : "Continue building skills with a plan for consistent progress."}
              </p>
              <div
                className="pp-plan-price"
                aria-live="polite"
                aria-atomic="true"
              >
                <strong>{trial ? "$0" : money(prices[billing])}</strong>
                <span>
                  {trial
                    ? "for " + subscriptionConfig.trialDays + " days"
                    : "/ " + (billing === "monthly" ? "month" : "year")}
                </span>
              </div>
              <p className="pp-billing-note">
                {trial
                  ? "Explore the core learning experience."
                  : billing === "yearly"
                    ? money(prices.yearly) +
                      " billed yearly · equivalent to " +
                      money(prices.yearly / 12) +
                      "/month"
                    : money(prices.monthly) + " billed monthly"}
              </p>
              <Link
                className={trial ? "pp-plan-link" : "pp-plan-link pp-primary"}
                to={
                  trial ? "/register" : "/checkout?plan=pro&billing=" + billing
                }
              >
                {trial ? "Start your free trial" : "Choose Pro"}
                <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
              </Link>
              <h3>
                {trial
                  ? "Your trial includes"
                  : "Everything you need to keep learning"}
              </h3>
              <ul>
                {features.map((feature) => (
                  <li key={feature}>
                    <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
              <p className="pp-plan-footnote">
                {trial
                  ? "A focused introduction to your learning journey."
                  : "Choose monthly or yearly billing to suit your goals."}
              </p>
            </section>
          );
        })}
      </div>
      <section className="pp-explainer">
        <div>
          <FontAwesomeIcon icon={faRoute} aria-hidden="true" />
          <h2>One journey, from goal to project.</h2>
          <p>
            Choose a direction, understand your starting point, and build
            practical evidence of your skills.
          </p>
        </div>
        <Link to="/paths">
          Explore the learning paths{" "}
          <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
        </Link>
      </section>
      <section className="pp-faq" aria-labelledby="pricing-questions">
        <div>
          <span>Before you get started</span>
          <h2 id="pricing-questions">A few things to know.</h2>
          <p>Keep your focus on the learning ahead.</p>
        </div>
        <div>
          <details>
            <summary>What’s included in the free trial?</summary>
            <p>
              The {subscriptionConfig.trialDays}-day trial introduces the same
              core learning workflow: paths, lessons, assessments, skill
              tracking and projects.
            </p>
          </details>
          <details>
            <summary>How does yearly pricing compare?</summary>
            <p>
              Yearly Pro is {money(prices.yearly)} per year, compared with{" "}
              {money(prices.monthly * 12)} for twelve monthly periods. That is
              approximately {saving}% less.
            </p>
          </details>
          <details>
            <summary>Where should I start?</summary>
            <p>
              Browse <Link to="/paths">learning paths</Link> to find a
              curriculum, or <Link to="/register">create an account</Link> and
              choose a career goal.
            </p>
          </details>
        </div>
      </section>
    </div>
  );
}
