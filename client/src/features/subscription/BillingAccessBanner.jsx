import { useLanguage } from "../../hooks/useLanguage";
import { Link } from "react-router";
import { useContext } from "react";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { BillingContext } from "./BillingContext";

export default function BillingAccessBanner({ compact = false }) {
  const { t, language } = useLanguage();
  const data = useContext(BillingContext);
  if (!data?.enabled || (compact && data.plan === "pro")) return null;
  const isPro = data.plan === "pro";
  const endDate = data.trial_ends_at && new Date(data.trial_ends_at).toLocaleDateString(language);
  return (
    <aside className={isPro ? "billing-access-banner billing-pro" : "billing-access-banner"}
      aria-label={t("Learning access", "صلاحية التعلّم")}>
      {isPro ? (
        <div className="billing-pro-status">
          <span className="billing-pro-icon"><BadgeCheck size={22} aria-hidden="true" /></span>
          <p>
            <strong><bdi dir="ltr">SkillPath Pro</bdi></strong>
            {t("Paid subscription verified", "اشتراكك المدفوع فعّال")}
          </p>
        </div>
      ) : (
        <p>
          {data.plan === "free_trial"
            ? t(`Trial ends ${endDate}. ${data.lesson_remaining} distinct lesson unlocks remain.`,
              `تنتهي التجربة في ${endDate}. عدد الدروس التي يمكنك فتحها قبل انتهائها ${data.lesson_remaining}.`)
            : data.plan === "trial_available"
              ? t("Your card-free trial is available. Activate it once when you are ready.", "يمكنك تفعيل التجربة المجانية مرة واحدة دون بطاقة دفع عندما تكون مستعدًا.")
              : t("Your learning access has expired. Your history and account are preserved.", "انتهت صلاحية التعلّم. ما زال حسابك وسجلّك محفوظين.")}
        </p>
      )}
      <Link to="/dashboard/billing">
        {["pro", "free_trial"].includes(data.plan)
          ? t("Usage and billing", "الاستخدام والفوترة")
          : t("Review access", "مراجعة صلاحية التعلّم")}
        {isPro && <ArrowRight size={16} aria-hidden="true" />}
      </Link>
    </aside>
  );
}
