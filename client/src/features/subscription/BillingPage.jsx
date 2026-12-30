import { useState } from "react";
import { useLanguage } from "../../hooks/useLanguage";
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
  const { t, language } = useLanguage();
  const statuses = {
    trialing: "فترة تجريبية", active: "فعّال", past_due: "متأخر الدفع",
    canceled: "ملغى", unpaid: "غير مدفوع", paused: "متوقف مؤقتًا",
    incomplete: "غير مكتمل", incomplete_expired: "انتهت مهلة الإكمال",
    draft: "مسودة", open: "بانتظار الدفع", paid: "مدفوعة",
    void: "ملغاة", uncollectible: "متعذّر تحصيلها",
  };
  const statusLabel = (status) => t(status?.replaceAll("_", " ") ?? "—", statuses[status] ?? "غير معروفة");
  const billingDate = (value, options = {}) =>
    new Date(value).toLocaleString(language, { dateStyle: "medium", ...options });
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
      setNotice(failure.response?.data?.reason === "payment_pending" ? "pending" : "unavailable");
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
    free_trial: t("Card-free trial", "تجربة دون بطاقة دفع"), pro: "SkillPath Pro", expired: t("Access expired", "انتهت صلاحية التعلّم"),
    trial_available: t("Trial available", "التجربة المجانية متاحة"), billing_disabled: t("Billing unavailable", "الفوترة غير متاحة"),
  };

  if (choosePlan && data && !data.requires_plan_selection) {
    return <Navigate to={continueTo} replace />;
  }

  return (
    <div className={`learner-workspace learner-account-page${choosePlan || standalone ? " billing-standalone" : ""}`}>
      <LearnerPageHeader
        title={showChoice ? t("Choose your learning plan", "اختر خطتك التعليمية") : t("Subscription and billing", "الاشتراك والفوترة")}
        description={showChoice ? t("Start a free trial or activate Pro to open your student dashboard.", "ابدأ تجربة مجانية أو فعّل Pro لفتح لوحة الطالب.") : t("Review your plan, usage, and Stripe invoices.", "راجع خطتك واستخدامك وفواتير Stripe.")}
      >
        <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => { setCheckoutBlocked(false); resource.refresh(); invoices.refresh(); }}>
          {t("Refresh billing", "تحديث بيانات الفوترة")}
        </button>
      </LearnerPageHeader>
      {data?.test_mode && <p className="learner-inline-note"><strong>{t("Stripe sandbox", "بيئة Stripe التجريبية")}</strong> · {t("Payments are simulated.", "المدفوعات تجريبية.")}</p>}
      {result === "canceled" && <Notice tone="info">{t("Checkout was canceled. You can pick it up from your plan below.", "أُلغيت عملية الدفع. يمكنك استئنافها من خطتك أدناه.")}</Notice>}
      {paymentConfirmed && <CheckoutReceipt
        key={params.get("session_id")}
        checkout={data.checkout}
        testMode={data.test_mode}
        proActive={proActive}
        activationDelayed={resource.timedOut || Boolean(resource.error)}
        continueTo={intent ? continueTo : undefined}
      />}
      {awaitingConfirmation && !paymentConfirmed && !resource.error && <p className="learner-inline-note" role="status">
        {resource.timedOut ? t("Payment confirmation is taking longer than expected. Refresh billing to check again.", "يستغرق تأكيد الدفع وقتًا أطول من المتوقع. حدّث بيانات الفوترة للتحقّق مجددًا.") : t("Confirming your payment with Stripe…", "جارٍ تأكيد دفعتك عبر Stripe…")}
      </p>}
      {returnedFromCheckout && checkoutExpired && <p className="learner-inline-note">
        {data?.plan === "pro" ? t("This checkout expired. Your existing Pro access is active.", "انتهت مهلة الدفع. اشتراكك الحالي في Pro ما زال فعّالًا.") : t("This checkout expired. You can start a new checkout from your plan below.", "انتهت مهلة الدفع. يمكنك بدء عملية دفع جديدة من خطتك أدناه.")}
      </p>}
      {notice && <Notice error>{notice === "pending"
        ? t("A payment is awaiting confirmation. Refresh billing to check again.", "هناك دفعة بانتظار التأكيد. حدّث بيانات الفوترة للتحقّق مجددًا.")
        : t("Billing could not be opened. Retry or contact the administrator.", "تعذّر فتح الفوترة. حاول مجددًا أو تواصل مع الإدارة.")}</Notice>}
      <ResourceState resource={resource}>
        {data && (showChoice ? (
          <PlanChoices data={data} busy={busy} onChoose={action} checkoutBlocked={checkoutBlocked} />
        ) : <div className="learner-account-grid">
          <section className="learner-panel" aria-labelledby="billing-plan-heading">
            <header className="learner-panel-heading"><h2 id="billing-plan-heading">{t("Your plan", "خطتك")}</h2></header>
            <div className="learner-panel-body learner-plan-body">
              <h3>{plans[data.plan]}</h3>
              {data.plan === "free_trial" && data.trial_ends_at && <p>
                {t("Ends", "تنتهي في")} <time dateTime={data.trial_ends_at}>{billingDate(data.trial_ends_at)}</time>.
                {paymentConfirmed ? t(" Your trial remains active while Pro activation is pending.", " تظل تجربتك سارية حتى تفعيل Pro.") : t(" Paid access starts only if you upgrade.", " يبدأ اشتراكك المدفوع عند الترقية فقط.")}
              </p>}
              {data.plan === "trial_available" && <p>{t(`Try learning for ${data.trial_days} days without a card.`, `جرّب التعلّم لمدة ${data.trial_days} أيام دون بطاقة دفع.`)}</p>}
              {data.cancel_at_period_end && data.ends_at && <p>{t("Paid access ends", "ينتهي الاشتراك المدفوع في")} <time dateTime={data.ends_at}>{billingDate(data.ends_at)}</time>.</p>}
              {data.provider_status && <p className="learner-muted">{t("Stripe status", "حالة الاشتراك في Stripe")} · {statusLabel(data.provider_status)}</p>}
              {data.enabled && <p className="learner-plan-price">
                <strong>{money(data.amount)}</strong> <span>{t("per month for Pro", "شهريًا لخطة Pro")}</span>
                {!data.cancel_at_period_end && <small>{t("Pro renews monthly until canceled.", "يتجدد اشتراك Pro شهريًا حتى الإلغاء.")}</small>}
              </p>}
              <div className="sp-actions">
                {data.enabled && data.plan === "trial_available" && <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => action("trial")}>
                  {busy === "trial" ? t("Starting…", "جارٍ التفعيل…") : t(`Activate ${data.trial_days}-day trial`, `تفعيل التجربة لمدة ${data.trial_days} أيام`)}
                </button>}
                {data.enabled && data.plan !== "pro" && data.checkout_configured && !awaitingConfirmation && !checkoutBlocked && <button type="button"
                  className={data.plan === "trial_available" ? "btn btn-outline" : "btn btn-primary"} disabled={Boolean(busy)} onClick={() => action("checkout")}>
                  {busy === "checkout" ? t("Opening…", "جارٍ الفتح…") : t("Upgrade to Pro", "الترقية إلى Pro")}
                </button>}
                {data.portal_available && <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => action("portal")}>
                  {busy === "portal" ? t("Opening…", "جارٍ الفتح…") : t("Manage in Stripe", "إدارة الاشتراك عبر Stripe")}
                </button>}
              </div>
              {data.enabled && !data.checkout_configured && data.plan !== "pro" && <p className="learner-muted">{t("Checkout is unavailable until pricing is configured.", "سيتاح الدفع بعد إعداد الأسعار.")}</p>}
            </div>
          </section>

          <section className="learner-panel" aria-labelledby="billing-usage-heading">
            <header className="learner-panel-heading"><h2 id="billing-usage-heading">{t("Learning usage", "استخدامك التعليمي")}</h2></header>
            <div className="learner-panel-body learner-billing-usage learner-progress">
              <div>
                <div className="learner-meter-heading"><strong>{t("Tutor requests today", "طلبات المعلّم الذكي اليوم")}</strong><span>{t(`${data.usage.used} / ${data.usage.limit} used`, `استخدمت ${data.usage.used} من ${data.usage.limit}`)}</span></div>
                {data.usage.limit > 0 && <progress aria-label={t("Tutor requests used today", "عدد طلبات المعلّم الذكي المستخدمة اليوم")} value={data.usage.used} max={data.usage.limit} />}
                <p className="learner-muted">{t(`${data.usage.remaining} remaining`, `المتبقي ${data.usage.remaining}`)}{data.usage.reserved > 0 && t(` · ${data.usage.reserved} in progress`, ` · قيد المعالجة ${data.usage.reserved}`)}</p>
                {data.usage.resets_at && <p className="learner-muted">{t("Resets", "يتجدد الرصيد في")} <time dateTime={data.usage.resets_at}>{billingDate(data.usage.resets_at, { timeStyle: "short", timeZone: data.usage.timezone })}</time>{data.usage.timezone && ` (${data.usage.timezone})`}</p>}
              </div>
              <div>
                <div className="learner-meter-heading"><strong>{t("Lesson access", "الوصول إلى الدروس")}</strong><span>{data.lesson_remaining == null ? (data.plan === "pro" || data.plan === "billing_disabled" ? t("Full access", "وصول كامل") : t("Trial inactive", "التجربة غير مفعّلة")) : t(`${data.lesson_remaining} unlocks left`, `الدروس المتبقية ${data.lesson_remaining}`)}</span></div>
                {data.lesson_remaining != null && <p className="learner-muted">{t("Trial unlocks are shared across paths. Replaying an unlocked lesson is free.", "تسري حصة الدروس التجريبية على جميع المسارات. لا تُخصم حصة إضافية عند إعادة مشاهدة درس مفتوح.")}</p>}
              </div>
              <Link to="/dashboard/path">{t("Open roadmap", "عرض خريطة التعلّم")}</Link>
            </div>
          </section>
        </div>)}
      </ResourceState>
      {!choosePlan && <section className="learner-panel" id="billing-invoices" aria-labelledby="billing-invoices-heading">
        <header className="learner-panel-heading"><h2 id="billing-invoices-heading">{t("Recent invoices", "أحدث الفواتير")}</h2></header>
        <ResourceState resource={{ ...invoices, error: invoices.error && t("Could not load invoices. Try again.", "تعذّر تحميل الفواتير. حاول مجددًا.") }}>
          {invoices.data?.invoices.length ? (
            <div className="learner-table-scroll" role="region" aria-label={t("Recent invoices", "أحدث الفواتير")} tabIndex={0}>
              <table className="learner-evidence-table">
                <thead><tr><th scope="col">{t("Invoice", "الفاتورة")}</th><th scope="col">{t("Date", "التاريخ")}</th><th scope="col">{t("Status", "الحالة")}</th><th scope="col">{t("Paid", "المبلغ المدفوع")}</th><th scope="col">{t("View", "عرض")}</th></tr></thead>
                <tbody>{invoices.data.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <th scope="row"><bdi>{invoice.number ?? invoice.id}</bdi></th>
                    <td>{invoice.created ? billingDate(invoice.created * 1000) : "—"}</td>
                    <td><span className="learner-state" data-state={invoice.status}>{statusLabel(invoice.status)}</span></td>
                    <td><bdi>{money(invoice.amount_paid, invoice.currency)}</bdi></td>
                    <td>{invoice.url?.startsWith("https://") && <a href={invoice.url} target="_blank" rel="noopener noreferrer">{t("View invoice", "عرض الفاتورة")}</a>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="learner-panel-body learner-muted">{t("Stripe invoices will appear here once they’re available.", "ستظهر فواتير Stripe هنا فور توفّرها.")}</p>}
        </ResourceState>
      </section>}
      {standalone && data && !data.requires_plan_selection && !paymentConfirmed && (
        <Link className="btn btn-primary" to={continueTo}>{t("Open your dashboard", "فتح لوحة الطالب")}</Link>
      )}
    </div>
  );
}
