import { useLanguage } from "../../../hooks/useLanguage";
import { Link, useSearchParams } from "react-router";
import { faCreditCard, faFlask, faMagnifyingGlass, faReceipt } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { money } from "../../subscription/billingApi";
import { AdminFeedback, AdminPagination, AdminResults, AdminStatus } from "../components/AdminData";
import "./Subscriptions.css";

const providerStates = {
  active: ["Active", "active"],
  past_due: ["Past due", "pending"],
  incomplete: ["Incomplete", "pending"],
  unpaid: ["Unpaid", "failed"],
  canceled: ["Canceled"],
  incomplete_expired: ["Incomplete expired"],
  trialing: ["Trialing", "active"],
};

const accessStates = {
  free_trial: ["Active trial", "active"],
  pro: ["Pro access", "active"],
  expired: ["Access expired", "failed"],
  trial_available: ["Trial available"],
  billing_disabled: ["Open access"],
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const counts = new Intl.NumberFormat();

function BillingDate({ value, fallback }) {
  return value ? <time dateTime={value}>{dateFormat.format(new Date(value))}</time>
    : <span className="subscriptions-muted">{fallback}</span>;
}

function BillingStatus({ state, states, fallback }) {
  const [label, tone] = states[state] ?? [state?.replaceAll("_", " ") ?? fallback];
  return <AdminStatus value={tone} label={label} />;
}

function BillingContent({ resource, loading, children }) {
  const { t } = useLanguage();
  if (resource.loading) return <AdminFeedback loading title={loading} />;
  if (resource.error) return <AdminFeedback error title={t("Could not load billing data", "تعذّر تحميل بيانات الفوترة")}
    action={<button type="button" className="btn btn-outline" onClick={resource.refresh}>{t("Try again", "حاول مجدداً")}</button>}>
    {resource.error}
  </AdminFeedback>;
  return children;
}

function BillingOverview({ resource }) {
  const { t } = useLanguage();
  const stats = resource.data;
  return <BillingContent resource={resource} loading={t("Loading billing overview", "جارٍ تحميل ملخص الفوترة")}>
    {stats && <dl className="subscriptions-metrics" aria-label={t("Billing overview", "ملخص الفوترة")}>
      <div>
        <dt>{t("Verified test amount paid", "إجمالي الدفعات التجريبية المؤكدة")}</dt>
        <dd>{money(stats.verified_test_amount_paid, stats.currency)}</dd>
      </div>
      <div>
        <dt>{t("Paid test invoices", "الفواتير التجريبية المدفوعة")}</dt>
        <dd>{counts.format(stats.paid_invoice_count)}</dd>
      </div>
      <div>
        <dt>{t("Active local trials", "التجارب المحلية النشطة")}</dt>
        <dd>{counts.format(stats.active_local_trials)}</dd>
      </div>
      <div>
        <dt>{t("Failed payment events", "حالات فشل الدفع")}</dt>
        <dd>{counts.format(stats.failed_payment_events)}</dd>
      </div>
      <div className={stats.pending_or_failed_events > 0 ? "subscriptions-metric-attention" : undefined}>
        <dt>{t("Needs reconciliation", "تحتاج إلى مطابقة")}</dt>
        <dd>{counts.format(stats.pending_or_failed_events)}</dd>
      </div>
    </dl>}
  </BillingContent>;
}

function resultsRange(data) {
  return `${counts.format(data.from)}–${counts.format(data.to)} of ${counts.format(data.total)}`;
}

function StudentAccess({ params, setParams }) {
  const { t } = useLanguage();
  const search = params.get("search") ?? "";
  const status = params.get("provider_status") ?? "";
  const trial = params.get("trial") === "1";
  const filtered = Boolean(search || status || trial);
  const request = new URLSearchParams({ page: params.get("page") ?? "1" });
  if (search) request.set("search", search);
  if (status) request.set("provider_status", status);
  if (trial) request.set("trial", "1");
  const users = useResource(`/api/admin/subscriptions?${request}`);
  const data = users.data;

  function applyFilters(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      search: form.get("search").trim(),
      provider_status: form.get("provider_status"),
      trial: form.get("trial"),
    };
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [name, value] of Object.entries(values)) {
        if (value) next.set(name, value);
        else next.delete(name);
      }
      next.delete("page");
      return next;
    });
  }

  function clearFilters() {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const name of ["search", "provider_status", "trial", "page"]) next.delete(name);
      return next;
    });
  }

  return <section className="subscriptions-section" aria-labelledby="students-heading">
    <h2 id="students-heading">{t("Student access", "صلاحيات الطلاب")}</h2>
    <p className="subscriptions-description">{t("Access reflects what a student can use. Pro access requires a verified invoice and an eligible paid period.", "تحدّد الصلاحيات ما يستطيع الطالب استخدامه. يتطلب اشتراك Pro فاتورة مؤكدة وفترة مدفوعة سارية.")}</p>
    <form key={JSON.stringify([search, status, trial])} className="sp-panel subscriptions-filters" onSubmit={applyFilters}>
      <label className="admin-search">
        <span>{t("Find a student", "البحث عن طالب")}</span>
        <span><Icon icon={faMagnifyingGlass} /><input type="search" name="search" defaultValue={search} maxLength={100} placeholder={t("Search by name or email", "ابحث بالاسم أو البريد الإلكتروني")} /></span>
      </label>
      <label>{t("Stripe status", "حالة Stripe")}
        <select name="provider_status" defaultValue={status}>
          <option value="">{t("All provider states", "كل حالات المزوّد")}</option>
          {Object.entries(providerStates).map(([state, [label]]) => <option key={state} value={state}>{label}</option>)}
        </select>
      </label>
      <label className="sp-check subscriptions-trial-filter">
        <input type="checkbox" name="trial" value="1" defaultChecked={trial} /> {t("Active local trials only", "التجارب المحلية النشطة فقط")}
      </label>
      <div className="subscriptions-filter-actions">
        <button className="btn btn-primary" type="submit">{t("Apply filters", "تطبيق التصفية")}</button>
        {filtered && <button className="btn btn-outline" type="button" onClick={clearFilters}>{t("Clear filters", "مسح التصفية")}</button>}
      </div>
    </form>
    <BillingContent resource={users} loading={t("Loading students", "جارٍ تحميل الطلاب")}>
      {data?.data.length > 0 ? <>
        <AdminResults title={t("Students", "الطلاب")} summary={resultsRange(data)}
          columns={[t("Student", "الطالب"), t("Access", "الصلاحيات"), t("Stripe status", "حالة Stripe"), t("Trial ends", "انتهاء التجربة"), t("Subscription ends", "انتهاء الاشتراك")]}>
          {data.data.map((user) => <tr key={user.id}>
            <th scope="row">{user.name}<small>{user.email}</small>
              {user.email?.endsWith("@demo.skillpath.invalid") && <small>{t("Demo account · simulated billing", "حساب تجريبي · محاكاة للفوترة")}</small>}
            </th>
            <td><BillingStatus state={user.plan} states={accessStates} fallback={t("Unknown access", "صلاحيات غير معروفة")} /></td>
            <td><BillingStatus state={user.provider_status} states={providerStates} fallback={t("No subscription", "لا يوجد اشتراك")} /></td>
            <td><BillingDate value={user.trial_ends_at} fallback={t("Not activated", "لم تُفعّل")} /></td>
            <td><BillingDate value={user.ends_at} fallback={t("Not scheduled", "غير محدّد")} /></td>
          </tr>)}
        </AdminResults>
        <AdminPagination title={t("Students", "الطلاب")} data={data} onPageChange={(page) => setParams((previous) => {
          const next = new URLSearchParams(previous);
          next.set("page", String(page));
          return next;
        })} />
      </> : <AdminFeedback title={filtered ? t("No students match these filters", "لا يوجد طلاب يطابقون التصفية") : t("No students to show", "لا يوجد طلاب للعرض")}
        action={filtered && <button type="button" className="btn btn-outline" onClick={clearFilters}>{t("Clear filters", "مسح التصفية")}</button>} />}
    </BillingContent>
  </section>;
}

function InvoiceHistory({ resource, onPageChange }) {
  const { t } = useLanguage();
  const payments = resource.data?.payments;
  return <section className="subscriptions-section" aria-labelledby="invoices-heading">
    <h2 id="invoices-heading">{t("Verified invoices", "الفواتير المؤكدة")}</h2>
    <p className="subscriptions-description">{t("Each confirmed Stripe test invoice appears once.", "تظهر كل فاتورة تجريبية مؤكدة من Stripe مرة واحدة.")}</p>
    <BillingContent resource={resource} loading={t("Loading verified invoices", "جارٍ تحميل الفواتير المؤكدة")}>
      {payments?.data.length > 0 ? <>
        <AdminResults title={t("Invoice history", "سجل الفواتير")} summary={resultsRange(payments)} columns={[t("Invoice", "الفاتورة"), t("Account ID", "رقم الحساب"), t("Paid", "المدفوع"), t("Verified on", "تاريخ التأكيد")]}>
          {payments.data.map((payment) => <tr key={payment.invoice_id}>
            <th scope="row" className="subscriptions-invoice-id">{payment.invoice_id}</th>
            <td>{payment.user_id ?? t("Account removed", "حُذف الحساب")}</td>
            <td className="subscriptions-amount">{money(payment.amount_paid, payment.currency)}</td>
            <td><BillingDate value={payment.verified_at} /></td>
          </tr>)}
        </AdminResults>
        <AdminPagination title={t("Invoices", "الفواتير")} data={payments} onPageChange={onPageChange} />
      </> : <AdminFeedback icon={faReceipt} title={t("No verified invoices yet", "لا توجد فواتير مؤكدة بعد")}>
        {t("Successful test payments will appear here after Stripe confirms them.", "ستظهر الدفعات التجريبية الناجحة هنا بعد تأكيدها من Stripe.")}
      </AdminFeedback>}
    </BillingContent>
  </section>;
}

export default function Subscriptions() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const showInvoices = params.get("view") === "invoices";
  const invoicePage = Number(params.get("invoice_page")) || 1;
  const stats = useResource("/api/admin/billing/statistics");
  const invoicePageResource = useResource(showInvoices && invoicePage > 1
    ? `/api/admin/billing/statistics?page=${invoicePage}` : null);
  const studentLink = new URLSearchParams(params);
  studentLink.delete("view");
  const invoiceLink = new URLSearchParams(params);
  invoiceLink.set("view", "invoices");

  return <div className="subscriptions-page">
    <Header title={<><Icon icon={faCreditCard} /> {t("Subscriptions", "الاشتراكات")}</>}>
      {t("Review student access, Stripe subscriptions, and verified invoices.", "راجع صلاحيات الطلاب واشتراكات Stripe والفواتير المؤكدة.")}
    </Header>
    <div className="subscriptions-environment">
      <span><Icon icon={faFlask} /> {t("Stripe test mode", "وضع الاختبار في Stripe")}</span>
      <p>{t("Payment totals reflect simulated transactions.", "تعرض إجماليات الدفع مبالغ معاملات تجريبية.")}</p>
    </div>
    <BillingOverview resource={stats} />
    <nav className="subscriptions-views" aria-label={t("Subscription views", "أقسام الاشتراكات")}>
      <Link to={`?${studentLink}`} aria-current={!showInvoices ? "page" : undefined}>{t("Student access", "صلاحيات الطلاب")}</Link>
      <Link to={`?${invoiceLink}`} aria-current={showInvoices ? "page" : undefined}>{t("Verified invoices", "الفواتير المؤكدة")}</Link>
    </nav>
    {showInvoices
      ? <InvoiceHistory resource={invoicePage > 1 ? invoicePageResource : stats} onPageChange={(page) => setParams((previous) => {
        const next = new URLSearchParams(previous);
        next.set("invoice_page", String(page));
        return next;
      })} />
      : <StudentAccess params={params} setParams={setParams} />}
  </div>;
}
