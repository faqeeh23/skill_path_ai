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
  if (resource.loading) return <AdminFeedback loading title={loading} />;
  if (resource.error) return <AdminFeedback error title="Could not load billing data"
    action={<button type="button" className="btn btn-outline" onClick={resource.refresh}>Try again</button>}>
    {resource.error}
  </AdminFeedback>;
  return children;
}

function BillingOverview({ resource }) {
  const stats = resource.data;
  return <BillingContent resource={resource} loading="Loading billing overview">
    {stats && <dl className="subscriptions-metrics" aria-label="Billing overview">
      <div>
        <dt>Verified test amount paid</dt>
        <dd>{money(stats.verified_test_amount_paid, stats.currency)}</dd>
      </div>
      <div>
        <dt>Paid test invoices</dt>
        <dd>{counts.format(stats.paid_invoice_count)}</dd>
      </div>
      <div>
        <dt>Active local trials</dt>
        <dd>{counts.format(stats.active_local_trials)}</dd>
      </div>
      <div>
        <dt>Failed payment events</dt>
        <dd>{counts.format(stats.failed_payment_events)}</dd>
      </div>
      <div className={stats.pending_or_failed_events > 0 ? "subscriptions-metric-attention" : undefined}>
        <dt>Needs reconciliation</dt>
        <dd>{counts.format(stats.pending_or_failed_events)}</dd>
      </div>
    </dl>}
  </BillingContent>;
}

function resultsRange(data) {
  return `${counts.format(data.from)}–${counts.format(data.to)} of ${counts.format(data.total)}`;
}

function StudentAccess({ params, setParams }) {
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
    <h2 id="students-heading">Student access</h2>
    <p className="subscriptions-description">Access reflects what a student can use. Pro access requires a verified invoice and an eligible paid period.</p>
    <form key={JSON.stringify([search, status, trial])} className="sp-panel subscriptions-filters" onSubmit={applyFilters}>
      <label className="admin-search">
        <span>Find a student</span>
        <span><Icon icon={faMagnifyingGlass} /><input type="search" name="search" defaultValue={search} maxLength={100} placeholder="Search by name or email" /></span>
      </label>
      <label>Stripe status
        <select name="provider_status" defaultValue={status}>
          <option value="">All provider states</option>
          {Object.entries(providerStates).map(([state, [label]]) => <option key={state} value={state}>{label}</option>)}
        </select>
      </label>
      <label className="sp-check subscriptions-trial-filter">
        <input type="checkbox" name="trial" value="1" defaultChecked={trial} /> Active local trials only
      </label>
      <div className="subscriptions-filter-actions">
        <button className="btn btn-primary" type="submit">Apply filters</button>
        {filtered && <button className="btn btn-outline" type="button" onClick={clearFilters}>Clear filters</button>}
      </div>
    </form>
    <BillingContent resource={users} loading="Loading students">
      {data?.data.length > 0 ? <>
        <AdminResults title="Students" summary={resultsRange(data)}
          columns={["Student", "Access", "Stripe status", "Trial ends", "Subscription ends"]}>
          {data.data.map((user) => <tr key={user.id}>
            <th scope="row">{user.name}<small>{user.email}</small></th>
            <td><BillingStatus state={user.plan} states={accessStates} fallback="Unknown access" /></td>
            <td><BillingStatus state={user.provider_status} states={providerStates} fallback="No subscription" /></td>
            <td><BillingDate value={user.trial_ends_at} fallback="Not activated" /></td>
            <td><BillingDate value={user.ends_at} fallback="Not scheduled" /></td>
          </tr>)}
        </AdminResults>
        <AdminPagination title="Students" data={data} onPageChange={(page) => setParams((previous) => {
          const next = new URLSearchParams(previous);
          next.set("page", String(page));
          return next;
        })} />
      </> : <AdminFeedback title={filtered ? "No students match these filters" : "No students to show"}
        action={filtered && <button type="button" className="btn btn-outline" onClick={clearFilters}>Clear filters</button>} />}
    </BillingContent>
  </section>;
}

function InvoiceHistory({ resource, onPageChange }) {
  const payments = resource.data?.payments;
  return <section className="subscriptions-section" aria-labelledby="invoices-heading">
    <h2 id="invoices-heading">Verified invoices</h2>
    <p className="subscriptions-description">Each confirmed Stripe test invoice appears once.</p>
    <BillingContent resource={resource} loading="Loading verified invoices">
      {payments?.data.length > 0 ? <>
        <AdminResults title="Invoice history" summary={resultsRange(payments)} columns={["Invoice", "Account ID", "Paid", "Verified on"]}>
          {payments.data.map((payment) => <tr key={payment.invoice_id}>
            <th scope="row" className="subscriptions-invoice-id">{payment.invoice_id}</th>
            <td>{payment.user_id ?? "Account removed"}</td>
            <td className="subscriptions-amount">{money(payment.amount_paid, payment.currency)}</td>
            <td><BillingDate value={payment.verified_at} /></td>
          </tr>)}
        </AdminResults>
        <AdminPagination title="Invoices" data={payments} onPageChange={onPageChange} />
      </> : <AdminFeedback icon={faReceipt} title="No verified invoices yet">
        Successful test payments will appear here after Stripe confirms them.
      </AdminFeedback>}
    </BillingContent>
  </section>;
}

export default function Subscriptions() {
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
    <Header title={<><Icon icon={faCreditCard} /> Subscriptions</>}>
      Review student access, Stripe subscriptions, and verified invoices.
    </Header>
    <div className="subscriptions-environment">
      <span><Icon icon={faFlask} /> Stripe test mode</span>
      <p>Payment totals reflect simulated transactions.</p>
    </div>
    <BillingOverview resource={stats} />
    <nav className="subscriptions-views" aria-label="Subscription views">
      <Link to={`?${studentLink}`} aria-current={!showInvoices ? "page" : undefined}>Student access</Link>
      <Link to={`?${invoiceLink}`} aria-current={showInvoices ? "page" : undefined}>Verified invoices</Link>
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
