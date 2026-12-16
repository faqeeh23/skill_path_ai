import { Link } from "react-router";

export default function PathActivationFeedback({ error, className, billingPath = "/dashboard/billing" }) {
  if (!error) return null;

  return <>
    <p className={className} role="alert">{error.message}</p>
    {error.requiresAccess && <Link to={billingPath}>Review learning access</Link>}
  </>;
}
