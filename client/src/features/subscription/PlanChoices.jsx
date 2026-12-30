import { useLanguage } from "../../hooks/useLanguage";
import { Reveal } from "../../components/ui/WorkspacePrimitives";
import { money } from "./billingApi";

export default function PlanChoices({ data, busy, onChoose, checkoutBlocked }) {
  const { t } = useLanguage();
  const trialAvailable = data.plan === "trial_available";
  const checkoutAvailable = data.checkout_configured && !checkoutBlocked;

  return <div className="learner-account-grid billing-plan-choices">
    <Reveal className="learner-panel learner-panel-body" aria-labelledby="free-plan-title">
      <h2 id="free-plan-title">{t("Free trial", "تجربة مجانية")}</h2>
      <p className="learner-plan-price"><strong>{money(0, data.currency)}</strong> {t(`for ${data.trial_days} days`, `لمدة ${data.trial_days} أيام`)}</p>
      <p>{t(
        `Includes ${data.trial_lessons} distinct lesson unlocks and ${data.trial_tutor_limit} AI tutor questions per day. No card required.`,
        `يمكنك فتح ${data.trial_lessons} دروس مختلفة وطرح ${data.trial_tutor_limit} أسئلة يوميًا على المعلّم الذكي دون الحاجة إلى بطاقة دفع.`,
      )}</p>
      {trialAvailable ? (
        <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => onChoose("trial")}>
          {busy === "trial" ? t("Starting…", "جارٍ التفعيل…") : t("Start free trial", "بدء التجربة المجانية")}
        </button>
      ) : <p className="learner-muted">{t("A free trial is unavailable while a subscription is on this account.", "لا تتوفر تجربة مجانية ما دام لديك اشتراك على هذا الحساب.")}</p>}
    </Reveal>
    <Reveal className="learner-panel learner-panel-body" delay={0.06} aria-labelledby="paid-plan-title">
      <h2 id="paid-plan-title">SkillPath Pro</h2>
      <p className="learner-plan-price"><strong>{money(data.amount, data.currency)}</strong> {t("per month", "شهريًا")}</p>
      <p>{t(
        `Includes full lesson access, project submissions, and ${data.pro_tutor_limit} AI tutor questions per day. Renews monthly until canceled.`,
        `تشمل الخطة جميع الدروس المتاحة وتقديم أفكار المشاريع وطرح ${data.pro_tutor_limit} سؤال يوميًا على المعلّم الذكي. يتجدد الاشتراك شهريًا حتى الإلغاء.`,
      )}</p>
      {checkoutAvailable ? (
        <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => onChoose("checkout")}>
          {busy === "checkout" ? t("Opening Stripe…", "جارٍ فتح Stripe…") : t("Choose Pro", "اختيار Pro")}
        </button>
      ) : <p className="learner-muted">{checkoutBlocked ? t("A payment is awaiting confirmation. Refresh billing to check again.", "هناك دفعة بانتظار التأكيد. حدّث بيانات الفوترة للتحقّق مجددًا.") : t("Paid checkout is currently unavailable.", "الدفع غير متاح حاليًا.")}</p>}
    </Reveal>
  </div>;
}
