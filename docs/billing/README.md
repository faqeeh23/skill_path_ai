# SkillPath AI subscriptions — implementation and operation

Implemented 2026-12-04 in `C:/xampp/htdocs/skill_path_ai`. Stripe Test Mode only. Browser preview was explicitly declined by the owner and was not performed.

## Approved behavior

Pro is USD19.99 per month, recurring until renewal is canceled. There is no annual plan. A new student's card-free, seven-day local trial begins after email verification. Existing students activate their seven days once using the billing page. The migration does not bulk-start, bulk-expire or rewrite existing accounts. A local trial never automatically converts to a subscription, and an upgrade does not create an additional Stripe trial.

Configurable defaults: three distinct trial lessons across the entire account, ten successful Tutor replies per day during the trial, and one hundred per day on Pro. Replaying a lesson, switching paths, retrying activation or resubscribing does not erase prior unlocks or learning history. Quota days reset at midnight Asia/Amman.

## Architecture and payment flow

React retains the existing axios/Sanctum/CSRF session integration. It requests capabilities and usage from Laravel; it cannot grant access from a URL, local state, supplied amount or supplied user ID. Laravel Cashier remains the subscription engine and Stripe SDK owner. Services under `server/app/Services/Billing` separate trial lifecycle, entitlement decisions, usage reservations, provider calls, Checkout coordination, event processing, notifications and reconciliation. `CashierSynchronizer` adapts Cashier's subscription-update handler, preserving a valid generic local trial when an upgrade is unpaid.

1. A verified active student explicitly requests an upgrade. Laravel validates the configured provider price: active test-mode USD1999 cents, licensed monthly recurring, interval count one and active product.
2. A per-account lock and durable Checkout operation reuse the same Stripe idempotency key after ambiguous failures. Open sessions are reused. Provider subscriptions in any nonterminal state block another Checkout. Expired sessions and completed sessions with terminal subscriptions advance the operation generation, permitting resubscription.
3. The server creates hosted Checkout with its own price, quantity, customer and trusted return URLs. React checks the returned HTTPS Stripe hostname before navigating. No card fields or card details pass through this application.
4. Return pages only display pending/canceled/verified state. Successful returns poll at most twenty times, then offer explicit refresh. A return URL never grants Pro.
5. `/stripe/webhook` requires a valid signature and configured signing secret, rejects live events, and retrieves canonical current Stripe objects. The application serializes event processing and account updates, records retries and returns 503 if synchronization fails. Duplicate event IDs are harmless; invoice aliases are deduplicated in statistics and payment notices.
6. Pro requires an active, unexpired Cashier subscription for the configured price AND a server-verified paid invoice covering the current time. Past-due/incomplete/unpaid status does not grant Pro. A valid local trial remains usable after an unsuccessful upgrade. Normal cancellation preserves eligible access until the paid period ends.
7. `billing:maintain --reconcile` recovers missed subscription/invoice synchronization from Stripe and sends one trial reminder. It is scheduled hourly through Laravel's existing scheduler. Verified payment/renewal and payment-attention notices appear in existing in-app notifications, independent of optional learning notices.

Stripe remains authoritative for customers, subscriptions, invoices and payments. The local event ledger retains minimal verification/coverage evidence; it is not a second payments engine or card store. Unknown Stripe customers do not gain local accounts or entitlements. Exceptions do not expose provider credentials.

## Entitlement matrix

- **Trial available:** account, billing, notifications, historical learning and one explicit activation; new restricted learning waits for activation.
- **Active trial:** goal/placement/gaps, personalized path activation, up to the configured distinct lessons, Tutor within unlocked eligible lessons and daily quota, and checkpoints tied to unlocked skills. Project idea submission requires Pro.
- **Verified Pro:** eligible published learning across paths, configured Tutor quota, checkpoints, adaptive actions, project idea submission/revision and human instructor review. Existing educational ownership, readiness, prerequisites and role rules still apply.
- **Expired/past-due without valid local trial:** account, billing, notifications and existing progress/attempt/Tutor/proposal histories remain readable; new restricted actions and media are denied.
- **Authorized instructor/admin:** billing limits do not obstruct operational duties. Existing role/ownership checks remain mandatory; role bypass does not authorize another instructor's content or student billing endpoints.

Lesson playback, transcript, progress writes and Tutor inference share server-side lesson checks. A locked lesson response omits playback URLs. Trial unlocking is explicit and transactionally checks the account-wide allowance under a user row lock. Checkpoint admission checks the unlocked skill. Tutor reservations use the same account lock, expire, release on failed inference, and recheck current access/quota before persisting success. Successful saved assistant messages are usage evidence. Already-started assessment attempts retain deadline/saved-answer semantics; billing does not rewrite assessment history.

## Database changes

Five stock Cashier migrations add customer/payment-method references, generic trial end, subscriptions, subscription items and meter fields. `2026_12_05_000001_create_billing_operations.php` adds nullable `billing_eligible_at` and `trial_started_at`, unique account/lesson unlocks, expiring Tutor reservations, one durable Checkout operation per account, and a minimal webhook verification/retry ledger. Its filename is December5; it was applied during this December4 implementation as the next migration in this checkout.

All six billing migrations were applied to the existing local database after isolated tests. No legitimate account was marked paid or used as a billing fixture. New fixtures for API/CLI verification used temporary SQLite; concurrency verification used a separate uniquely named MariaDB database, removed after the check. Existing learning rows were preserved.

## Configuration

From `server`, install the committed dependencies, then run `php artisan migrate` and `php artisan config:clear`. Cashier16.11 was already present in this working tree; its existing dependency work was preserved.

Set the following only in local server configuration, using `.env.example` as a placeholder guide:

```dotenv
BILLING_ENABLED=true
BILLING_TEST_MODE=true
STRIPE_SECRET=sk_test_REPLACE_LOCALLY
STRIPE_KEY=pk_test_REPLACE_LOCALLY
STRIPE_WEBHOOK_SECRET=whsec_REPLACE_WITH_THIS_ENDPOINT_SECRET
STRIPE_PRO_MONTHLY_PRICE_ID=price_REPLACE_WITH_TEST_MONTHLY_PRICE
STRIPE_PORTAL_CONFIGURATION_ID=bpc_REPLACE_WITH_TEST_PORTAL_CONFIG
CASHIER_CURRENCY=usd
FRONTEND_URL=http://localhost:5173
BILLING_TRIAL_DAYS=7
BILLING_TRIAL_LESSON_LIMIT=3
BILLING_TRIAL_TUTOR_LIMIT=10
BILLING_PRO_TUTOR_LIMIT=100
```

Hosted server-created Checkout does not require client-side Stripe.js or a publishable key. A missing publishable key is not replaced with fabricated credentials. Never expose the secret, webhook secret or internal AI credentials through Vite. Live keys and live events are deliberately unsupported. Keep frontend/API origin and Sanctum configuration consistent with the existing local installation.

Keep `php artisan schedule:work` running, or invoke `php artisan billing:maintain --reconcile` for an explicit pass. Existing local operations already start the Laravel scheduler. Reconciliation failures return a nonzero command result and do not fabricate successful billing. Run only one scheduler for the same installation.

## Stripe Dashboard setup

Use the Stripe test environment. Create an active product **SkillPath Pro**, with one licensed recurring **USD19.99 monthly** price and no trial/annual alternative. Copy its `price_...` into the server configuration. The implementation already created/validated test price `price_1Uj2k01oK1zsG35oNkTdPBN4` in the connected account, lookup key `skillpath_pro_usd_1999_monthly_v1`.

Enable a test Customer Portal configuration with invoice history, payment-method updates, name/address updates and cancellation at period end. Keep plan changes disabled for this single-plan application. The configured portal was created through the real test API. Stripe handles recurring invoices and payment details; local pages show actual provider invoices.

For a reachable hosted test endpoint, register `/stripe/webhook` and use the installed Cashier API version (`2026-08-26.dahlia` in this checkout). Subscribe to Cashier's events plus the application events listed below. Use that endpoint's own signing secret; a Dashboard endpoint secret and a CLI listener secret are different. This task does not deploy or register a production endpoint.

## Local Stripe CLI forwarding

Official Stripe CLI1.56.0 was downloaded to the user's temporary directory and its official release SHA256 was verified. Use an installed official CLI for ongoing development. Sign in with `stripe login`, selecting the correct test account; do not paste an API secret into a committed command/script.

```powershell
stripe listen --events customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.updated,customer.deleted,payment_method.automatically_updated,invoice.payment_action_required,invoice.payment_succeeded,invoice.paid,invoice.payment_failed,checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired --forward-to http://localhost:8000/stripe/webhook
```

Save the listener's `whsec_...` locally as `STRIPE_WEBHOOK_SECRET`, clear Laravel configuration and keep the listener running. Adjust port8000 to the actual API port. CLI1.56 requires an explicit `--events` selection. For Dashboard delivery use the Dashboard endpoint secret instead. Never print either secret in test evidence.

Use official test card `4242 4242 4242 4242`, a future expiry and test CVC in hosted Checkout when manually reviewing the UI. The automated verification used Stripe's official `pm_card_visa` fixture through the API; it did not enter that card into hosted Checkout or open a browser. Follow [Stripe testing](https://docs.stripe.com/testing), [Checkout](https://docs.stripe.com/payments/checkout), [webhooks](https://docs.stripe.com/webhooks), [Customer Portal](https://docs.stripe.com/customer-management) and [Laravel Cashier](https://laravel.com/docs/12.x/billing).

## UI changes

Pricing compares the card-free trial and monthly Pro with actual configured limits and explicit test/recurring disclosures. Checkout requires an explicit server action. Student billing shows verified access, trial activation, expiry, remaining distinct lessons, used/reserved Tutor requests, reset time, Portal access and actual recent invoices. Pending confirmation is bounded. The workspace banner and lesson/roadmap/project/Tutor states explain restrictions and link to billing without deleting history.

Admin subscriptions show real paginated students, provider state, trial dates, cancellation end, verified test invoice history and reconciliation failures. Invoice IDs are deduplicated. Test collections are explicitly labeled as test payments rather than real revenue; user counts are never multiplied by price.

## Verification and remaining checks

See `verification/` for sanitized actual-provider, concurrency and automated-check evidence, and `changed-files.json` for billing-scope paths and hashes. This report does not treat older unrelated working-tree changes as newly authored billing work.

Actual Stripe test API verified the configured product/price, hosted Checkout creation/expiry and Portal creation. An official API test payment created an active subscription. Stripe CLI delivered signed HTTP events to the actual Laravel kernel using an isolated database; verified paid invoice coverage enabled Pro. Cancellation at period end was synchronized while Pro remained available. Synthetic test subscriptions were canceled during cleanup, and the temporary listener/server were stopped. The saved evidence omits customer IDs, card details and credentials. The main application signing secret was not overwritten by the isolated listener secret.

Actual MariaDB concurrency used four independent PHP processes for distinct unlocks: exactly three accepted and one denied. Two simultaneous Tutor reservations at limit1 accepted exactly one. The temporary database was removed and only test fixtures were used.

Automated tests cover activation once, existing accounts, expiry, ownership, locked media/Tutor, failed usage release, midnight reset, reservations, configured price validation, duplicate/tampered Checkout, completed-session recovery/resubscription, paid evidence, duplicate/out-of-order/retry webhooks, payment failure, paid coverage renewal/expiry, cancellation grace and deduplicated notices.

**Explicitly unverified:** visual/browser review, keyboard/device behavior, actual hosted Checkout card-entry completion, 3DS/decline UI, Portal cancellation clicks, a real calendar renewal or Stripe Test Clock renewal, production payments/deployment and ongoing webhook delivery on the main development server. The temporary CLI forwarding check verifies the implementation through a separate local port; ongoing main-server delivery requires the listener/Dashboard endpoint setup above. Renewal/expiry policies have isolated automated coverage, not a claim of elapsed monthly live operation.

Docker, GitHub code analysis, Safe Runner, deployment and AI model optimization remain excluded. Formal learning completion and project-specific outcome scope retain the owner's prior deferred decisions. Existing published content readiness limitations remain visible; billing does not fabricate missing curriculum.
