import { Reveal } from "../../components/ui/WorkspacePrimitives";
import { money } from "./billingApi";

export default function PlanChoices({ data, busy, onChoose, checkoutBlocked }) {
  const trialAvailable = data.plan === "trial_available";
  const checkoutAvailable = data.checkout_configured && !checkoutBlocked;

  return <div className="learner-account-grid billing-plan-choices">
    <Reveal className="learner-panel learner-panel-body" aria-labelledby="free-plan-title">
      <h2 id="free-plan-title">Free trial</h2>
      <p className="learner-plan-price"><strong>{money(0, data.currency)}</strong> for {data.trial_days} days</p>
      <p>Includes {data.trial_lessons} distinct lesson unlocks and {data.trial_tutor_limit} AI tutor questions per day. No card required.</p>
      {trialAvailable ? (
        <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => onChoose("trial")}>
          {busy === "trial" ? "Starting…" : "Start free trial"}
        </button>
      ) : <p className="learner-muted">A free trial is unavailable while a subscription is on this account.</p>}
    </Reveal>
    <Reveal className="learner-panel learner-panel-body" delay={0.06} aria-labelledby="paid-plan-title">
      <h2 id="paid-plan-title">SkillPath Pro</h2>
      <p className="learner-plan-price"><strong>{money(data.amount, data.currency)}</strong> per month</p>
      <p>Includes full lesson access, project submissions, and {data.pro_tutor_limit} AI tutor questions per day. Renews monthly until canceled.</p>
      {checkoutAvailable ? (
        <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => onChoose("checkout")}>
          {busy === "checkout" ? "Opening Stripe…" : "Choose Pro"}
        </button>
      ) : <p className="learner-muted">{checkoutBlocked ? "A payment is awaiting confirmation. Refresh billing to check again." : "Paid checkout is currently unavailable."}</p>}
    </Reveal>
  </div>;
}
