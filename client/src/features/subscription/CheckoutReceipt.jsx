import { useState } from "react";
import { faCircleCheck } from "@fortawesome/free-solid-svg-icons";
import { Link } from "react-router";
import { Icon } from "../../components/ui/SharedUi";
import { money } from "./billingApi";
import "./CheckoutReceipt.css";

export default function CheckoutReceipt({ checkout, testMode, proActive, activationDelayed, continueTo = "/dashboard/path" }) {
  const [printRun, setPrintRun] = useState(0);
  const hasTotal = Number.isInteger(checkout.amount_total) && checkout.currency === "usd";

  return (
    <section className="checkout-confirmation" aria-labelledby="checkout-confirmation-heading">
      <div className="checkout-confirmation-copy">
        <div className="checkout-confirmation-status" role="status">
          <Icon icon={faCircleCheck} /> {testMode ? "Simulated payment confirmed" : "Payment confirmed"}
        </div>
        <h2 id="checkout-confirmation-heading">{proActive ? "Your Pro access is active" : "Your payment was received"}</h2>
        <p role={proActive ? undefined : "status"}>
          {proActive ? "Continue with your learning path, or review your receipt details below."
            : activationDelayed ? "Pro activation is taking longer than expected. Refresh billing to check again."
              : "Your Pro access is being activated. You can view your invoice now."}
        </p>
        <div className="sp-actions">
          {proActive && <Link className="btn btn-primary" to={continueTo}>Continue learning</Link>}
          <a className={proActive ? "btn btn-outline" : "btn btn-primary"} href="#billing-invoices">View invoices</a>
        </div>
      </div>

      <div className="checkout-printer">
        <div className="checkout-printer-case" aria-hidden="true">
          <span>SkillPath AI</span>
          <i />
        </div>
        <div className="checkout-printer-output">
          <div className="checkout-printer-paper" key={printRun}>
            <p>SkillPath Pro</p>
            <dl>
              <div><dt>Billing cycle</dt><dd>Monthly</dd></div>
              {hasTotal && <div><dt>{testMode ? "Simulated payment" : "Total paid"}</dt><dd>{money(checkout.amount_total, checkout.currency)}</dd></div>}
            </dl>
            <p className="checkout-printer-provider">Processed by Stripe</p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost checkout-printer-replay" onClick={() => setPrintRun((run) => run + 1)}>
          Replay animation
        </button>
      </div>
    </section>
  );
}
