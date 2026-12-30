import { useLanguage } from "../../hooks/useLanguage";
import { Link } from "react-router";
export default function Checkout() {
  const { t } = useLanguage();
  return (
    <div className="sp-public sp-narrow">
      <header className="product-heading">
        <h1>{t("Secure test checkout", "دفع تجريبي آمن")}</h1>
        <p>
          {t(
            "Review your subscription and limits before opening Stripe Checkout. Pro is USD19.99 per month, renewing monthly until canceled. No card information is collected by SkillPath AI.",
            "راجع اشتراكك وحدود الاستخدام قبل الانتقال إلى Stripe. تبلغ تكلفة Pro الشهرية 19.99 دولارًا أمريكيًا ويتجدد الاشتراك شهريًا حتى الإلغاء. لا تجمع SkillPath AI بيانات بطاقتك.",
          )}
        </p>
      </header>
      <p>
        {t("Only Stripe Test Mode is enabled. A return URL does not prove payment.", "يعمل Stripe في الوضع التجريبي فقط. لا يكفي الرجوع من صفحة الدفع لتأكيد العملية.")}
      </p>
      <Link className="btn btn-accent" to="/dashboard/billing">
        {t("Review subscription and continue", "مراجعة الاشتراك والمتابعة")}
      </Link>
    </div>
  );
}
