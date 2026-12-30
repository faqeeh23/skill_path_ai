import { useLanguage } from "../../hooks/useLanguage";
import { useState } from "react";
import { faCircleCheck } from "@fortawesome/free-solid-svg-icons";
import { Link } from "react-router";
import { Icon } from "../../components/ui/SharedUi";
import { money } from "./billingApi";
import "./CheckoutReceipt.css";

export default function CheckoutReceipt({ checkout, testMode, proActive, activationDelayed, continueTo = "/dashboard/path" }) {
  const { t } = useLanguage();
  const [printRun, setPrintRun] = useState(0);
  const hasTotal = Number.isInteger(checkout.amount_total) && checkout.currency === "usd";

  return (
    <section className="checkout-confirmation" aria-labelledby="checkout-confirmation-heading">
      <div className="checkout-confirmation-copy">
        <div className="checkout-confirmation-status" role="status">
          <Icon icon={faCircleCheck} /> {testMode ? t("Simulated payment confirmed", "تم تأكيد الدفعة التجريبية") : t("Payment confirmed", "تم تأكيد الدفع")}
        </div>
        <h2 id="checkout-confirmation-heading">{proActive ? t("Your Pro access is active", "اشتراكك في Pro فعّال") : t("Your payment was received", "استلمنا دفعتك")}</h2>
        <p role={proActive ? undefined : "status"}>
          {proActive ? t("Continue with your learning path, or review your receipt details below.", "تابع مسارك التعليمي أو راجع تفاصيل الإيصال أدناه.")
            : activationDelayed ? t("Pro activation is taking longer than expected. Refresh billing to check again.", "يستغرق تفعيل Pro وقتًا أطول من المتوقع. حدّث بيانات الفوترة للتحقّق مجددًا.")
              : t("Your Pro access is being activated. You can view your invoice now.", "جارٍ تفعيل اشتراكك في Pro. يمكنك عرض فاتورتك الآن.")}
        </p>
        <div className="sp-actions">
          {proActive && <Link className="btn btn-primary" to={continueTo}>{t("Continue learning", "متابعة التعلّم")}</Link>}
          <a className={proActive ? "btn btn-outline" : "btn btn-primary"} href="#billing-invoices">{t("View invoices", "عرض الفواتير")}</a>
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
              <div><dt>{t("Billing cycle", "دورة الفوترة")}</dt><dd>{t("Monthly", "شهرية")}</dd></div>
              {hasTotal && <div><dt>{testMode ? t("Simulated payment", "دفعة تجريبية") : t("Total paid", "المبلغ المدفوع")}</dt><dd><bdi>{money(checkout.amount_total, checkout.currency)}</bdi></dd></div>}
            </dl>
            <p className="checkout-printer-provider">{t("Processed by Stripe", "تمت المعالجة عبر Stripe")}</p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost checkout-printer-replay" onClick={() => setPrintRun((run) => run + 1)}>
          {t("Replay animation", "إعادة عرض الحركة")}
        </button>
      </div>
    </section>
  );
}
