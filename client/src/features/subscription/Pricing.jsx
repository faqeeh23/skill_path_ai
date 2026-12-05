import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCheck } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../../hooks/useAuth";
import { useResource } from "../learning/hooks/useResource";
import { money } from "./billingApi";
import "./Pricing.css";

function PlanCard({ name, price, period, description, features, note, featured, action }) {
  return (
    <section className={`price-plan${featured ? " price-plan--pro" : ""}`} aria-label={name}>
      <div className="price-plan-heading">
        <div className="price-plan-title"><h2>{name}</h2><span>{featured ? "Keep building" : "Find your starting point"}</span></div>
        <p className="price-plan-amount">{price}<span>{period}</span></p>
        <p className="price-plan-description">{description}</p>
      </div>
      <div className="price-plan-content">
        <ul>{features.map((feature) => <li key={feature}><FontAwesomeIcon icon={faCheck} aria-hidden="true" /><span>{feature}</span></li>)}</ul>
        <div className="price-plan-action">{action}<p>{note}</p></div>
      </div>
    </section>
  );
}

function PlanDetails({ data, user }) {
  const staff = user && user.role !== "student";
  const workspace = user?.role === "admin" ? "/admin" : "/instructor";
  const trialFeatures = ["Goal, placement and skill-gap analysis", "Your personalized learning roadmap",
    `${data.trial_lessons} distinct lesson previews across your account`, `${data.trial_tutor_limit} tutor questions per day`,
    "Checkpoints within unlocked lessons", "Your learning history, kept in one place"];
  const proFeatures = ["All published, eligible lessons across paths", `${data.pro_tutor_limit} tutor questions per day`,
    "Adaptive checkpoints and remediation", "Project idea submission and revision", "Instructor review of your project idea", "Your existing learning progress preserved"];
  const action = (pro) => staff
    ? <Link className="price-action" to={workspace}>Open your workspace <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>
    : !data.enabled || (pro && !data.checkout_configured)
      ? <span className="price-action price-action--unavailable" aria-disabled="true">{pro ? "Upgrade currently unavailable" : "Trial currently unavailable"}</span>
      : <Link className="price-action" to={user ? "/dashboard/billing" : pro ? "/login" : "/register"}>
        {user ? pro ? "Review Pro upgrade" : "Check your trial access" : pro ? "Sign in to upgrade" : "Start your free trial"}
        <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
      </Link>;
  return (
    <>
      {data.test_mode && <p className="price-test-notice"><span>Test environment</span> Payments are simulated. No real charges.</p>}
      {!data.enabled && <p className="price-availability" role="status">Subscriptions are temporarily unavailable. You can still explore the curriculum.</p>}
      {staff && <p className="price-availability">These plans apply to student learning. Your {user.role} workspace does not require a student subscription.</p>}
      <div className="price-plans" id="compare-plans">
        <PlanCard name="Explore" price={money(0, data.currency)} period={`for ${data.trial_days} days`}
          description="Get to know your strengths and experience a focused way to learn."
          features={trialFeatures} action={action(false)}
          note="No credit card. Your trial never automatically becomes a paid subscription." />
        <PlanCard name="SkillPath Pro" featured price={money(data.amount, data.currency)} period="per month"
          description="Continue your learning with more lesson access, practice and guidance."
          features={proFeatures} action={action(true)}
          note="Renews monthly until canceled. Cancel renewal in Stripe’s portal; eligible access continues through your paid period." />
      </div>
      <section className="price-content-note" aria-labelledby="price-content-heading">
        <h2 id="price-content-heading">Choose a direction.<br />Check what’s ready.</h2>
        <div><p>Available lessons vary by curriculum. Pro unlocks eligible published content, so check your path before choosing a plan.</p>
          <Link to="/paths">Explore learning paths <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link></div>
      </section>
      <section className="price-faq" aria-labelledby="price-faq-heading">
        <div><span>Before you start</span><h2 id="price-faq-heading">A few things to know.</h2></div>
        <div className="price-faq-items">
          <details><summary>When does my trial begin?</summary><p>For new students, the {data.trial_days}-day trial begins after email verification. Existing students can activate it once from their billing page. No card is required.</p></details>
          <details><summary>How do lesson and tutor limits work?</summary><p>Your trial includes {data.trial_lessons} distinct lessons across your entire account and {data.trial_tutor_limit} tutor questions per day. Replaying an unlocked lesson does not use another lesson preview. Pro includes {data.pro_tutor_limit} tutor questions per day. Daily quotas reset at midnight, Asia/Amman. Failed tutor requests do not consume a successful-response allowance.</p></details>
          <details><summary>Can I cancel Pro?</summary><p>Yes. Cancel renewal through Stripe’s customer portal. Eligible access remains available through the period you already paid for. Your learning history is preserved. There is one monthly plan and no annual commitment.</p></details>
          <details><summary>Does Pro include project code evaluation?</summary><p>Pro includes project idea submission, revision and instructor review. It does not include GitHub code analysis or running project code, and a subscription does not certify an implemented project.</p></details>
        </div>
      </section>
    </>
  );
}

export default function Pricing() {
  const plans = useResource("/api/plans");
  const { user } = useAuth();
  return (
    <div className="price-page">
      <div className="price-shell">
        <header className="price-heading">
          <h1>Choose your next step.</h1>
          <p>Start with a free trial, or keep building with SkillPath Pro.</p>
        </header>
        {plans.loading ? <p className="price-resource" role="status">Loading plans…</p>
          : plans.error ? <div className="price-resource" role="alert"><p>Plans could not be loaded. Try again to see current pricing.</p><button className="btn btn-outline" onClick={plans.refresh}>Try again</button></div>
          : plans.data ? <PlanDetails data={plans.data} user={user} />
          : <p className="price-resource" role="status">Plans are currently unavailable. Please try again later.</p>}
      </div>
    </div>
  );
}
