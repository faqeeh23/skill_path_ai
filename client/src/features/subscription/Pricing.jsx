import { Link } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";
import { money } from "./billingApi";
import "./billing.css";
export default function Pricing() {
  const plans = useResource("/api/plans");
  const { user } = useAuth();
  const data = plans.data;
  return (
    <div className="sp-public billing-pricing">
      <header className="product-heading">
        <h1>
          Find your starting point.
          <br />
          Choose how far to take it.
        </h1>
        <p>
          Assess what you know, follow focused lessons, and keep your learning
          evidence together.
        </p>
      </header>
      <ResourceState resource={plans}>
        {data && (
          <>
            <p className="billing-test-notice">
              Stripe Test Mode. Payments are simulated; no real charges.
            </p>
            <div className="billing-plan-comparison">
              <section>
                <h2>Explore</h2>
                <p className="billing-price">
                  {money(0)} <span>for {data.trial_days} days</span>
                </p>
                <p>
                  No credit card. Begins after email verification for new
                  students; existing students activate once.
                </p>
                <ul>
                  <li>Goal, placement and skill-gap analysis</li>
                  <li>Personalized roadmap</li>
                  <li>
                    {data.trial_lessons} distinct lesson previews across your
                    account
                  </li>
                  <li>{data.trial_tutor_limit} tutor questions per day</li>
                  <li>Checkpoints within unlocked lessons</li>
                  <li>Learning progress history</li>
                </ul>
                <Link
                  className="btn btn-outline"
                  to={user ? "/dashboard/billing" : "/register"}
                >
                  Start your trial
                </Link>
                <p>The trial does not auto-convert or charge you.</p>
              </section>
              <section>
                <h2>SkillPath Pro</h2>
                <p className="billing-price">
                  {money(data.amount)} <span>per month</span>
                </p>
                <p>
                  Monthly recurring subscription. Cancel renewal in Stripe’s
                  portal; eligible paid access continues through the paid
                  period.
                </p>
                <ul>
                  <li>All published, eligible lessons across learning paths</li>
                  <li>{data.pro_tutor_limit} tutor questions per day</li>
                  <li>Adaptive checkpoints and remediation</li>
                  <li>
                    Project idea submission, revision and instructor review
                  </li>
                  <li>Existing progress preserved when you resubscribe</li>
                </ul>
                <Link
                  className="btn btn-accent"
                  to={user ? "/dashboard/billing" : "/login"}
                >
                  Review Pro upgrade
                </Link>
                <p>
                  No annual plan. A subscription does not certify implemented
                  code.
                </p>
              </section>
            </div>
            <section className="learning-section">
              <h2>Clear limits, real learning</h2>
              <p>
                Ready content varies by curriculum. A subscription unlocks
                eligible published material; it does not create missing lessons.
                Trial limits apply across paths, and failed tutor dependency
                requests do not consume a successful-response allowance.
              </p>
              <Link to="/paths">Inspect curriculum availability</Link>
            </section>
          </>
        )}
      </ResourceState>
    </div>
  );
}
