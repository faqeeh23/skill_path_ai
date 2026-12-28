import { Link } from "react-router";
import { useResource } from "../learning/hooks/useResource";
export default function BillingAccessBanner({ compact = false }) {
  const resource = useResource("/api/billing/subscription");
  const data = resource.data;
  if (!data?.enabled || (compact && data.plan === "pro")) return null;
  return (
    <aside className="billing-access-banner" aria-label="Learning access">
      <p>
        {data.plan === "free_trial"
          ? `Trial ends ${new Date(data.trial_ends_at).toLocaleDateString()}. ${data.lesson_remaining} distinct lesson unlocks remain.`
          : data.plan === "pro"
            ? "SkillPath Pro — verified paid access."
            : data.plan === "trial_available"
              ? "Your card-free trial is available. Activate it once when you are ready."
              : "Your learning access has expired. Your history and account are preserved."}
      </p>
      <Link to="/dashboard/billing">
        {["pro", "free_trial"].includes(data.plan)
          ? "Usage and billing"
          : "Review access"}
      </Link>
    </aside>
  );
}
