import { useLanguage } from "../../hooks/useLanguage";
import { Link } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../../hooks/useAuth";
import { useResource } from "../learning/hooks/useResource";
import { money } from "./billingApi";
import { PricingSection } from "../../components/ui/PricingSection";
import "./Pricing.css";

function PlanDetails({ data, user }) {
  const { t } = useLanguage();
  const staff = user && user.role !== "student";
  const workspace = user?.role === "admin" ? "/admin" : "/instructor";
  const trialFeatures = [t("Goal, placement and skill-gap analysis", "تحديد الهدف والمستوى والمهارات التي تحتاج إلى تطويرها"), t("Your personalized learning roadmap", "خريطة تعلّم مخصّصة لك"),
    t(`${data.trial_lessons} distinct lesson previews across your account`, `عدد الدروس المتاحة ${data.trial_lessons}`), t(`${data.trial_tutor_limit} tutor questions per day`, `عدد الأسئلة اليومية ${data.trial_tutor_limit}`),
    t("Checkpoints within unlocked lessons", "اختبارات قصيرة في الدروس المفتوحة"), t("Your learning history, kept in one place", "سجل تعلّمك في مكان واحد")];
  const proFeatures = [t("All published, eligible lessons across paths", "جميع الدروس المنشورة المتاحة ضمن خطتك"), t(`${data.pro_tutor_limit} tutor questions per day`, `عدد الأسئلة اليومية ${data.pro_tutor_limit}`),
    t("Adaptive checkpoints and remediation", "تقييمات تكيّفية ومراجعة المهارات"), t("Project idea submission and revision", "تقديم فكرة مشروع وتعديلها"), t("Instructor review of your project idea", "مراجعة المدرّس لفكرتك"), t("Your existing learning progress preserved", "الاحتفاظ بتقدّمك السابق")];
  const action = (pro) => staff
    ? <Link className="price-action" to={workspace}>{t("Open your workspace", "افتح مساحة عملك")} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link>
    : !data.enabled || (pro && !data.checkout_configured)
      ? <span className="price-action price-action--unavailable" aria-disabled="true">{pro ? t("Upgrade currently unavailable", "الترقية غير متاحة حاليًا") : t("Trial currently unavailable", "التجربة غير متاحة حاليًا")}</span>
      : <Link className="price-action" to={user ? "/dashboard/billing" : pro ? "/login" : "/register"}>
        {user ? pro ? t("Review Pro upgrade", "راجع الترقية") : t("Check your trial access", "تحقّق من تجربتك المجانية") : pro ? t("Sign in to upgrade", "سجّل الدخول للترقية") : t("Start your free trial", "ابدأ تجربتك المجانية")}
        <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
      </Link>;
  const plans = [
    {
      id: "explore", name: t("Explore", "استكشاف"), price: money(0, data.currency), period: t('for ' + data.trial_days + ' days', 'لمدة ' + data.trial_days + ' أيام'),
      description: t("Try a learning path and see which skills to practice first.", "جرّب مسارًا تعليميًا وحدّد المهارات التي تحتاج إلى تدريب أولًا."),
      features: trialFeatures, action: action(false),
      note: t("No credit card. Your trial never automatically becomes a paid subscription.", "لن تحتاج إلى بطاقة ولن تتحول التجربة إلى اشتراك مدفوع تلقائيًا."),
    },
    {
      id: "pro", name: "SkillPath Pro", featured: true, price: money(data.amount, data.currency), period: t('per ' + data.interval, 'شهريًا'),
      description: t("Keep learning with published lessons, skill practice, and project feedback.", "واصل التعلّم بالدروس المنشورة والتمارين وملاحظات المدرّس على مشروعك."),
      features: proFeatures, action: action(true),
      note: t("Renews monthly until canceled. Cancel through Stripe and keep eligible access through your paid period.", "يتجدد شهريًا حتى الإلغاء عبر Stripe. تبقى صلاحياتك حتى نهاية الفترة المدفوعة."),
    },
  ];
  return (
    <>
      {data.test_mode && <p className="price-test-notice"><span>{t("Test environment", "بيئة تجريبية")}</span> {t("Payments are simulated. No real charges.", "جميع المدفوعات تجريبية ولا تُحصّل مبالغ حقيقية.")}</p>}
      {!data.enabled && <p className="price-availability" role="status">{t("Subscriptions are temporarily unavailable. You can still explore the curriculum.", "الاشتراكات غير متاحة مؤقتًا. لا يزال بإمكانك تصفّح المنهج.")}</p>}
      {staff && <p className="price-availability">{t(
        `These plans apply to student learning. Your ${user.role} workspace does not require a student subscription.`,
        "هذه الخطط للطلاب. يمكنك استخدام مساحة عملك دون اشتراك طالب.",
      )}</p>}
      <PricingSection plans={plans} />
      <section className="price-content-note" aria-labelledby="price-content-heading">
        <h2 id="price-content-heading">{t("Check your curriculum", "تعرّف إلى منهجك")}</h2>
        <div><p>{t("Available lessons vary by curriculum. Pro unlocks eligible published content, so check your path before choosing a plan.", "تختلف الدروس المنشورة حسب المنهج. راجع المحتوى المتاح لمسارك قبل اختيار الخطة.")}</p>
          <Link to="/paths">{t("Explore learning paths", "استكشف المسارات التعليمية")} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" /></Link></div>
      </section>
      <section className="price-faq" aria-labelledby="price-faq-heading">
        <h2 id="price-faq-heading">{t("Before you start", "قبل أن تبدأ")}</h2>
        <div className="price-faq-items">
          <details><summary>{t("When does my trial begin?", "متى تبدأ التجربة؟")}</summary><p>{t(<>Your {data.trial_days}-day trial begins when you select Start free trial after verifying your email. No card is required.</>, `تبدأ التجربة لمدة ${data.trial_days} أيام عند اختيارها بعد تأكيد بريدك، دون بطاقة.`)}</p></details>
          <details><summary>{t("How do lesson and tutor limits work?", "ما حدود الدروس والأسئلة؟")}</summary><p>{t(<>Your trial includes {data.trial_lessons} distinct lessons across your entire account and {data.trial_tutor_limit} tutor questions per day. Replaying an unlocked lesson does not use another lesson preview. Pro includes {data.pro_tutor_limit} tutor questions per day. Daily quotas reset at midnight, Asia/Amman. Failed tutor requests do not consume a successful-response allowance.</>, `تتضمن التجربة ${data.trial_lessons} دروس مختلفة و${data.trial_tutor_limit} أسئلة يوميًا. الإعادة مجانية. تتيح الخطة المدفوعة ${data.pro_tutor_limit} سؤال يوميًا. يتجدد الرصيد منتصف الليل بتوقيت عمّان ولا تُحتسب الطلبات الفاشلة.`)}</p></details>
          <details><summary>{t("Can I cancel Pro?", "هل يمكنني إلغاء الاشتراك؟")}</summary><p>{t("Yes. Cancel renewal through Stripe’s customer portal. Eligible access remains available through the period you already paid for. Your learning history is preserved. There is one monthly plan and no annual commitment.", "نعم. ألغِ التجديد من بوابة Stripe. يمكنك متابعة التعلّم حتى نهاية الفترة المدفوعة مع الاحتفاظ بسجلك. الخطة شهرية ولا تتطلب التزامًا سنويًا.")}</p></details>
          <details><summary>{t("Does Pro include project code evaluation?", "هل يشمل الاشتراك تقييم الكود؟")}</summary><p>{t("Pro includes project idea submission, revision and instructor review. It does not include GitHub code analysis or running project code, and a subscription does not certify an implemented project.", "تشمل الخطة تقديم فكرة مشروع وتعديلها ومراجعة المدرّس لها. لا تشمل تحليل الكود أو تشغيله أو اعتماد تنفيذ المشروع.")}</p></details>
        </div>
      </section>
    </>
  );
}

export default function Pricing() {
  const { t } = useLanguage();
  const plans = useResource("/api/plans");
  const { user } = useAuth();
  return (
    <div className="price-page">
      <div className="price-shell">
        <header className="price-heading">
          <h1>{t("Try a path. Keep learning.", "اختر مسارًا وواصل التعلّم.")}</h1>
          <p>{t("Start with a free trial, or keep building with SkillPath Pro.", "ابدأ بتجربة مجانية أو واصل التعلّم مع SkillPath Pro.")}</p>
        </header>
        {plans.loading ? <p className="price-resource" role="status">{t("Loading plans…", "جارٍ تحميل الخطط…")}</p>
          : plans.error ? <div className="price-resource" role="alert"><p>{t("Plans could not be loaded. Try again to see current pricing.", "تعذّر تحميل الخطط. حاول مجددًا لعرض الأسعار الحالية.")}</p><button className="btn btn-outline" onClick={plans.refresh}>{t("Try again", "حاول مرة أخرى")}</button></div>
          : plans.data ? <PlanDetails data={plans.data} user={user} />
          : <p className="price-resource" role="status">{t("Plans are currently unavailable. Please try again later.", "الخطط غير متاحة حاليًا. حاول لاحقًا.")}</p>}
      </div>
    </div>
  );
}
