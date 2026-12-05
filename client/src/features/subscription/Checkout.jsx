import { Link } from "react-router";
export default function Checkout() {
  return (
    <div className="sp-public sp-narrow">
      <header className="product-heading">
        <h1>Secure test checkout</h1>
        <p>
          Review your subscription and limits before opening Stripe Checkout.
          Pro is USD19.99 per month, renewing monthly until canceled. No card
          information is collected by SkillPath AI.
        </p>
      </header>
      <p>
        Only Stripe Test Mode is enabled. A return URL does not prove payment.
      </p>
      <Link className="btn btn-accent" to="/dashboard/billing">
        Review subscription and continue
      </Link>
    </div>
  );
}
