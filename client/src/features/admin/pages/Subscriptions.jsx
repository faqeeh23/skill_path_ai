import { useState } from "react";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState, Pagination } from "../../learning/components/FeatureUi";
import { money } from "../../subscription/billingApi";
export default function Subscriptions() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [trial, setTrial] = useState(false);
  const [page, setPage] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const params = new URLSearchParams({
    page: String(page),
    search: query,
    trial: String(Number(trial)),
  });
  if (status) params.set("provider_status", status);
  const users = useResource(`/api/admin/subscriptions?${params}`);
  const stats = useResource(
    `/api/admin/billing/statistics?page=${paymentsPage}`,
  );
  return (
    <>
      <header className="product-heading">
        <h1>Subscriptions and verified billing</h1>
        <p>
          Inspect actual account access, provider state and confirmed test
          invoices. Test payments are not real revenue.
        </p>
      </header>
      <p className="billing-test-notice">
        Stripe Test Mode. All amounts below are simulated collections.
      </p>
      <ResourceState resource={stats}>
        {stats.data && (
          <>
            <dl className="learning-summary">
              <div>
                <dt>Verified test invoices paid</dt>
                <dd>{stats.data.paid_invoice_count}</dd>
              </div>
              <div>
                <dt>Verified test amount paid</dt>
                <dd>{money(stats.data.verified_test_amount_paid)}</dd>
              </div>
              <div>
                <dt>Active local trial windows</dt>
                <dd>{stats.data.active_local_trials}</dd>
              </div>
              <div>
                <dt>Historical failed-payment events</dt>
                <dd>{stats.data.failed_payment_events}</dd>
              </div>
              <div>
                <dt>Events needing reconciliation</dt>
                <dd>{stats.data.pending_or_failed_events}</dd>
              </div>
            </dl>
          </>
        )}
      </ResourceState>
      <section className="learning-section">
        <h2>Student access and provider subscriptions</h2>
        <form
          className="skill-toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(search);
            setPage(1);
          }}
        >
          <label>
            Find student
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label>
            Stripe status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All provider states</option>
              {[
                "active",
                "past_due",
                "incomplete",
                "unpaid",
                "canceled",
                "incomplete_expired",
                "trialing",
              ].map((state) => (
                <option key={state} value={state}>
                  {state.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="sp-check">
            <input
              type="checkbox"
              checked={trial}
              onChange={(e) => {
                setTrial(e.target.checked);
                setPage(1);
              }}
            />
            Only active local trial windows
          </label>
          <button className="btn btn-outline">Apply search</button>
        </form>
        <ResourceState resource={users}>
          <div className="skill-table-wrap">
            <table className="skill-table">
              <caption>
                Entitlement state can differ from Stripe status; paid access
                requires a verified invoice and eligible paid period.
              </caption>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Access</th>
                  <th>Provider state</th>
                  <th>Trial end</th>
                  <th>Paid cancellation end</th>
                </tr>
              </thead>
              <tbody>
                {users.data?.data.map((user) => (
                  <tr key={user.id}>
                    <th scope="row">
                      {user.name}
                      <br />
                      <small>{user.email}</small>
                    </th>
                    <td>{user.plan.replaceAll("_", " ")}</td>
                    <td>{user.provider_status ?? "No subscription"}</td>
                    <td>
                      {user.trial_ends_at
                        ? new Date(user.trial_ends_at).toLocaleString()
                        : "Not activated"}
                    </td>
                    <td>
                      {user.ends_at
                        ? new Date(user.ends_at).toLocaleString()
                        : "Not scheduled"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {users.data?.total === 0 && <p>No matching students.</p>}
          <Pagination data={users.data} page={page} setPage={setPage} />
        </ResourceState>
      </section>
      <section className="learning-section">
        <h2>Verified invoice history</h2>
        <ResourceState resource={stats}>
          <div className="skill-table-wrap">
            <table className="skill-table">
              <caption>
                Deduplicated by provider invoice ID; subscription counts are not
                treated as revenue.
              </caption>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Account ID</th>
                  <th>Paid</th>
                  <th>Verified on</th>
                </tr>
              </thead>
              <tbody>
                {stats.data?.payments.data.map((payment) => (
                  <tr key={payment.invoice_id}>
                    <th scope="row">{payment.invoice_id}</th>
                    <td>{payment.user_id ?? "Account removed"}</td>
                    <td>{money(payment.amount_paid, payment.currency)}</td>
                    <td>{new Date(payment.verified_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {stats.data?.payments.total === 0 && (
            <p>
              No verified test invoices recorded. No payment history has been
              fabricated.
            </p>
          )}
          <Pagination
            data={stats.data?.payments}
            page={paymentsPage}
            setPage={setPaymentsPage}
          />
        </ResourceState>
      </section>
    </>
  );
}
