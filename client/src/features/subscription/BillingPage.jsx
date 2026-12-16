import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";
import { Notice } from "../../components/ui/SharedUi";
import { useResource } from "../learning/hooks/useResource";
import { ResourceState } from "../learning/components/FeatureUi";
import { isCheckoutPaid, money } from "./billingApi";
import CheckoutReceipt from "./CheckoutReceipt";
import PlanChoices from "./PlanChoices";
import useBillingStatus from "./useBillingStatus";
import { pathIntent, withPathIntent } from "../auth/pathIntent";
import { LearnerPageHeader } from "../student/LearnerWorkspace";
import "./billing.css";

const checkoutIntentKey = "skillpath.planCheckoutIntent";

function readCheckoutIntent() {
  try {
    return pathIntent(sessionStorage.getItem(checkoutIntentKey) ?? "");
  } catch {
    return null;
  }
}

export default function BillingPage({ choosePlan = false, standalone = false }) {
  const { result } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const intent = pathIntent(params) ?? (result ? readCheckoutIntent() : null);
  const resource = useBillingStatus(
    params.get("session_id"),
    result === "success" && !!params.get("session_id"),
  );
  const invoices = useResource(choosePlan ? null : "/api/billing/invoices");
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);
  const [checkoutBlocked, setCheckoutBlocked] = useState(false);
  async function action(name) {
    setBusy(name);
    setNotice(null);
    try {
      await getCsrfCookie();
      const { data } = await api.post(`/api/billing/${name}`);
      if (name === "trial") {
        resource.refresh();
        return;
      }
      if (name === "checkout") {
        try {
          if (intent) sessionStorage.setItem(checkoutIntentKey, new URLSearchParams(intent).toString());
          else sessionStorage.removeItem(checkoutIntentKey);
        } catch {
          // Checkout remains available when browser storage is disabled.
        }
      }
      if (name === "checkout" && data.checkout_completed) {
        navigate(`/billing/success?session_id=${encodeURIComponent(data.session_id)}`);
        return;
      }
      const target = new URL(
        name === "portal" ? data.portal_url : data.checkout_url,
      );
      if (
        target.protocol !== "https:" ||
        !["checkout.stripe.com", "billing.stripe.com"].includes(target.hostname)
      )
        throw new Error("Unexpected billing destination");
      window.location.assign(target.href);
    } catch (failure) {
      if (name === "checkout" && failure.response?.data?.reason === "payment_pending") {
        setCheckoutBlocked(true);
        resource.refresh();
      }
      setNotice({
        error: true,
        message:
          failure.response?.data?.message ??
          "Billing could not be opened. Retry or contact the administrator.",
      });
    } finally {
      setBusy(null);
    }
  }
  const data = resource.data;
  const showChoice = choosePlan || (result === "canceled" && data?.requires_plan_selection);
  const requestedPage = location.state?.destination;
  const dashboardDestination = typeof requestedPage === "string" && /^\/(?:dashboard|choose-path)(?:[/?#]|$)/.test(requestedPage)
    ? requestedPage : "/dashboard";
  const continueTo = intent ? withPathIntent("/dashboard/onboarding", intent) : dashboardDestination;
  const returnedFromCheckout = result === "success" && Boolean(params.get("session_id"));
  const paymentConfirmed = returnedFromCheckout && isCheckoutPaid(data?.checkout);
  const proActive = data?.plan === "pro";
  const checkoutExpired = data?.checkout?.status === "expired";
  const awaitingConfirmation = returnedFromCheckout && !checkoutExpired && (!paymentConfirmed || !proActive);
  const plans = {
    free_trial: "Card-free trial", pro: "SkillPath Pro", expired: "Access expired",
    trial_available: "Trial available", billing_disabled: "Billing unavailable",
  };

  if (choosePlan && data && !data.requires_plan_selection) {
    return <Navigate to={continueTo} replace />;
  }

  return (
    <div className={`learner-workspace learner-account-page${choosePlan || standalone ? " billing-standalone" : ""}`}>
      <LearnerPageHeader
        title={showChoice ? "Choose your learning plan" : "Subscription and billing"}
        description={showChoice ? "Start a free trial or activate Pro to open your student dashboard." : "Review your plan, usage, and Stripe invoices."}
      >
        <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => { setCheckoutBlocked(false); resource.refresh(); invoices.refresh(); }}>
          Refresh billing
        </button>
      </LearnerPageHeader>
      {data?.test_mode && <p className="learner-inline-note"><strong>Stripe sandbox</strong> · Payments are simulated.</p>}
      {result === "canceled" && <Notice tone="info">Checkout was canceled. You can pick it up from your plan below.</Notice>}
      {paymentConfirmed && <CheckoutReceipt
        key={params.get("session_id")}
        checkout={data.checkout}
        testMode={data.test_mode}
        proActive={proActive}
        activationDelayed={resource.timedOut || Boolean(resource.error)}
        continueTo={intent ? continueTo : undefined}
      />}
      {awaitingConfirmation && !paymentConfirmed && !resource.error && <p className="learner-inline-note" role="status">
        {resource.timedOut ? "Payment confirmation is taking longer than expected. Refresh billing to check again." : "Confirming your payment with Stripe…"}
      </p>}
      {returnedFromCheckout && checkoutExpired && <p className="learner-inline-note">
        {data?.plan === "pro" ? "This checkout expired. Your existing Pro access is active." : "This checkout expired. You can start a new checkout from your plan below."}
      </p>}
      <Notice error={notice?.error}>{notice?.message}</Notice>
      <ResourceState resource={resource}>
        {data && (showChoice ? (
          <PlanChoices data={data} busy={busy} onChoose={action} checkoutBlocked={checkoutBlocked} />
        ) : <div className="learner-account-grid">
          <section className="learner-panel" aria-labelledby="billing-plan-heading">
            <header className="learner-panel-heading"><h2 id="billing-plan-heading">Your plan</h2></header>
            <div className="learner-panel-body learner-plan-body">
              <h3>{plans[data.plan]}</h3>
              {data.plan === "free_trial" && data.trial_ends_at && <p>
                Ends <time dateTime={data.trial_ends_at}>{billingDate(data.trial_ends_at)}</time>.
                {paymentConfirmed ? " Your trial remains active while Pro activation is pending." : " Paid access starts only if you upgrade."}
              </p>}
              {data.plan === "trial_available" && <p>Try learning for {data.trial_days} days without a card.</p>}
              {data.cancel_at_period_end && data.ends_at && <p>Paid access ends <time dateTime={data.ends_at}>{billingDate(data.ends_at)}</time>.</p>}
              {data.provider_status && <p className="learner-muted">Stripe status · {data.provider_status.replaceAll("_", " ")}</p>}
              {data.enabled && <p className="learner-plan-price">
                <strong>{money(data.amount)}</strong> <span>per month for Pro</span>
                {!data.cancel_at_period_end && <small>Pro renews monthly until canceled.</small>}
              </p>}
              <div className="sp-actions">
                {data.enabled && data.plan === "trial_available" && <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => action("trial")}>
                  {busy === "trial" ? "Starting…" : `Activate ${data.trial_days}-day trial`}
                </button>}
                {data.enabled && data.plan !== "pro" && data.checkout_configured && !awaitingConfirmation && !checkoutBlocked && <button type="button"
                  className={data.plan === "trial_available" ? "btn btn-outline" : "btn btn-primary"} disabled={Boolean(busy)} onClick={() => action("checkout")}>
                  {busy === "checkout" ? "Opening…" : "Upgrade to Pro"}
                </button>}
                {data.portal_available && <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => action("portal")}>
                  {busy === "portal" ? "Opening…" : "Manage in Stripe"}
                </button>}
              </div>
              {data.enabled && !data.checkout_configured && data.plan !== "pro" && <p className="learner-muted">Checkout is unavailable until pricing is configured.</p>}
            </div>
          </section>

          <section className="learner-panel" aria-labelledby="billing-usage-heading">
            <header className="learner-panel-heading"><h2 id="billing-usage-heading">Learning usage</h2></header>
            <div className="learner-panel-body learner-billing-usage learner-progress">
              <div>
                <div className="learner-meter-heading"><strong>Tutor requests today</strong><span>{data.usage.used} / {data.usage.limit} used</span></div>
                {data.usage.limit > 0 && <progress aria-label="Tutor requests used today" value={data.usage.used} max={data.usage.limit} />}
                <p className="learner-muted">{data.usage.remaining} remaining{data.usage.reserved > 0 && ` · ${data.usage.reserved} in progress`}</p>
                {data.usage.resets_at && <p className="learner-muted">Resets <time dateTime={data.usage.resets_at}>{billingDate(data.usage.resets_at, { timeStyle: "short", timeZone: data.usage.timezone })}</time>{data.usage.timezone && ` (${data.usage.timezone})`}</p>}
              </div>
              <div>
                <div className="learner-meter-heading"><strong>Lesson access</strong><span>{data.lesson_remaining == null ? (data.plan === "pro" || data.plan === "billing_disabled" ? "Full access" : "Trial inactive") : `${data.lesson_remaining} unlocks left`}</span></div>
                {data.lesson_remaining != null && <p className="learner-muted">Trial unlocks are shared across paths. Replaying an unlocked lesson is free.</p>}
              </div>
              <Link to="/dashboard/path">Open roadmap</Link>
            </div>
          </section>
        </div>)}
      </ResourceState>
      {!choosePlan && <section className="learner-panel" id="billing-invoices" aria-labelledby="billing-invoices-heading">
        <header className="learner-panel-heading"><h2 id="billing-invoices-heading">Recent invoices</h2></header>
        <ResourceState resource={invoices}>
          {invoices.data?.invoices.length ? (
            <div className="learner-table-scroll" role="region" aria-label="Recent invoices" tabIndex={0}>
              <table className="learner-evidence-table">
                <thead><tr><th scope="col">Invoice</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Paid</th><th scope="col">View</th></tr></thead>
                <tbody>{invoices.data.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <th scope="row">{invoice.number ?? invoice.id}</th>
                    <td>{invoice.created ? billingDate(invoice.created * 1000) : "—"}</td>
                    <td><span className="learner-state" data-state={invoice.status}>{invoice.status}</span></td>
                    <td>{money(invoice.amount_paid, invoice.currency)}</td>
                    <td>{invoice.url?.startsWith("https://") && <a href={invoice.url} target="_blank" rel="noopener noreferrer">View invoice</a>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="learner-panel-body learner-muted">Stripe invoices will appear here once they’re available.</p>}
        </ResourceState>
      </section>}
      {standalone && data && !data.requires_plan_selection && !paymentConfirmed && (
        <Link className="btn btn-primary" to={continueTo}>Open your dashboard</Link>
      )}
    </div>
  );
}

function billingDate(value, options = {}) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", ...options });
}
