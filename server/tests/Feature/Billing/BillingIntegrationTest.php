<?php

namespace Tests\Feature\Billing;

use App\Enums\BillingPlan;
use App\Enums\Feature;
use App\Exceptions\BillingDenied;
use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Skill;
use App\Models\User;
use App\Services\Billing\EntitlementService;
use App\Services\Billing\StripeGateway;
use App\Services\Billing\SubscriptionService;
use App\Services\Billing\TrialService;
use App\Services\Billing\UsageLimitService;
use Illuminate\Auth\Events\Verified;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Mockery;
use Tests\TestCase;

use Illuminate\Support\Facades\Route;
use Carbon\Carbon;
class BillingIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['billing.enabled' => true, 'billing.test_mode' => true, 'billing.pro.price_id' => 'price_test_pro', 'cashier.webhook.secret' => 'whsec_isolated_test', 'cashier.secret' => 'sk_test_isolated', 'billing.trial.lesson_limit' => 3]);
    }

    private function student(): array
    {
        $user = User::factory()->create();
        app(TrialService::class)->start($user);
        $user->refresh();
        $goal = CareerGoal::create(['name' => 'Web', 'slug' => 'web']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $path->skills()->attach($skill->id, ['is_required' => true]);
        $enrollment = $user->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $teacher = User::factory()->create(['role' => 'instructor']);
        $lessons = [];
        for ($i = 0; $i < 4; $i++) {
            $lesson = Lesson::create(['title' => 'Lesson '.$i, 'skill_id' => $skill->id, 'instructor_id' => $teacher->id, 'status' => 'published', 'processing_status' => 'ready', 'video_url' => 'https://example.test/video'.$i.'.mp4', 'transcript' => 'Teaching context']);
            $lesson->forceFill(['content_version' => 1])->save();
            $enrollment->pathItems()->create(['lesson_id' => $lesson->id, 'sequence' => $i + 1]);
            $lessons[] = $lesson;
        }

        return [$user, $lessons, $enrollment];
    }

    public function test_new_student_must_choose_a_plan_after_email_verification(): void
    {
        $new = User::factory()->unverified()->create();
        $this->actingAs($new)->postJson('/api/billing/trial')->assertForbidden();
        $new->markEmailAsVerified();
        event(new Verified($new));

        $this->assertNull($new->fresh()->trial_started_at);
        $this->getJson('/api/billing/subscription')->assertOk()->assertJsonPath('requires_plan_selection', true);
        $this->getJson('/api/student/dashboard')->assertForbidden()->assertJsonPath('reason', 'plan_selection_required');
        $this->postJson('/api/billing/trial')->assertNoContent();
        $new->refresh();
        $end = $new->trial_ends_at;
        $this->assertNotNull($end);
        $this->getJson('/api/billing/subscription')->assertOk()->assertJsonPath('requires_plan_selection', false);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('journey.step', 'select_path');

        $this->travel(2)->days();
        $this->postJson('/api/billing/trial')->assertNoContent();
        $this->assertTrue($new->fresh()->trial_ends_at->equalTo($end));
    }

    public function test_new_student_can_choose_pro_without_starting_a_trial(): void
    {
        $student = User::factory()->create(['stripe_id' => 'cus_test_1']);
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('subscription')->andReturn($this->remoteSubscription());
        $gateway->shouldReceive('invoice')->andReturn($this->invoice());
        $this->app->instance(StripeGateway::class, $gateway);

        $this->webhook('evt_sub', 'customer.subscription.created', ['id' => 'sub_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->actingAs($student)->getJson('/api/billing/subscription')->assertOk()
            ->assertJsonPath('requires_plan_selection', true);

        $this->webhook('evt_paid', 'invoice.paid', ['id' => 'in_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->getJson('/api/billing/subscription')->assertOk()
            ->assertJsonPath('plan', 'pro')->assertJsonPath('requires_plan_selection', false);
        $this->getJson('/api/student/dashboard')->assertOk();
        $this->assertNull($student->fresh()->trial_started_at);
    }

    public function test_expiry_keeps_history_and_billing_available_but_denies_new_learning(): void
    {
        [$user,$lessons] = $this->student();
        $this->travel(8)->days();
        $this->actingAs($user)->getJson('/api/billing/subscription')->assertOk()->assertJsonPath('plan', 'expired');
        $this->getJson('/api/student/skills')->assertOk();
        $this->getJson('/api/student/paths')->assertOk();
        $this->postJson('/api/student/lessons/'.$lessons[0]->id.'/unlock')->assertForbidden()->assertJsonPath('reason', 'subscription_required');
        $this->postJson('/api/billing/trial')->assertNoContent();
        $this->assertTrue($user->fresh()->trial_ends_at->isPast());
        $this->assertDatabaseCount('path_items', 4);
    }

    public function test_three_distinct_lessons_are_atomic_idempotent_and_urls_remain_hidden(): void
    {
        [$user,$lessons] = $this->student();
        $this->actingAs($user);
        $this->getJson('/api/student/lessons/'.$lessons[0]->id)->assertOk()->assertJsonPath('playback_url', null)->assertJsonPath('access.can_unlock', true);
        foreach (array_slice($lessons, 0, 3) as $lesson) {
            $this->postJson('/api/student/lessons/'.$lesson->id.'/unlock')->assertOk();
        }
        $this->postJson('/api/student/lessons/'.$lessons[0]->id.'/unlock')->assertOk();
        $this->assertDatabaseCount('trial_lesson_access', 3);
        $this->postJson('/api/student/lessons/'.$lessons[3]->id.'/unlock')->assertForbidden()->assertJsonPath('reason', 'lesson_limit_reached');
        $this->getJson('/api/lessons/'.$lessons[3]->id.'/playback')->assertForbidden();
        $this->postJson('/api/student/lessons/'.$lessons[3]->id.'/tutor/messages', ['question' => 'Explain'])->assertForbidden();
        $this->getJson('/api/student/lessons/'.$lessons[3]->id.'/transcript')->assertForbidden();
        $this->assertDatabaseCount('trial_lesson_access', 3);
    }

    public function test_unavailable_and_unauthorized_lessons_do_not_consume_allowance(): void
    {
        [$user,$lessons] = $this->student();
        $lessons[0]->update(['video_url' => null]);
        $this->actingAs($user)->postJson('/api/student/lessons/'.$lessons[0]->id.'/unlock')->assertConflict();
        $this->actingAs(User::factory()->create())->postJson('/api/student/lessons/'.$lessons[1]->id.'/unlock')->assertNotFound();
        $this->assertDatabaseCount('trial_lesson_access', 0);
    }

    public function test_concurrent_reservations_and_upstream_failure_release_quota(): void
    {
        [$user,$lessons] = $this->student();
        config(['billing.trial.tutor_limit' => 1]);
        $usage = app(UsageLimitService::class);
        $id = $usage->reserve($user);
        try {
            $usage->reserve($user);
            $this->fail('Reservation exceeded quota');
        } catch (BillingDenied $e) {
            $this->assertSame('tutor_limit_reached', $e->reason);
        }
        $usage->finish($id, false);
        $this->assertSame(1, $usage->usage($user)['remaining']);
        app(EntitlementService::class)->unlock($user, $lessons[0]);
        Http::fake(['*' => Http::response([], 503)]);
        $this->actingAs($user)->postJson('/api/student/lessons/'.$lessons[0]->id.'/tutor/messages', ['question' => 'Explain this lesson'])->assertStatus(503);
        $this->assertSame(1, $usage->usage($user)['remaining']);
        $this->assertDatabaseCount('tutor_messages', 0);
    }

    public function test_trial_project_denial_is_machine_readable(): void
    {
        [$user] = $this->student();
        $this->actingAs($user)->postJson('/api/student/project-proposals', ['title' => 'Idea', 'description' => 'An educational proposal with sufficient detail.'])->assertForbidden()->assertJsonPath('reason', 'subscription_required');
        $this->getJson('/api/student/project-proposals')->assertOk();
        $this->getJson('/api/admin/subscriptions')->assertForbidden();
    }

    private function remoteSubscription(string $status = 'active'): array
    {
        return ['id' => 'sub_test_1', 'customer' => 'cus_test_1', 'livemode' => false, 'status' => $status, 'metadata' => ['type' => 'default'], 'trial_end' => null, 'cancel_at_period_end' => false,
            'canceled_at' => $status === 'canceled' ? time() : null, 'items' => ['data' => [['id' => 'si_test_1', 'quantity' => 1, 'price' => ['id' => 'price_test_pro', 'product' => 'prod_test_1']]]]];
    }

    private function invoice(): array
    {
        return ['id' => 'in_test_1', 'customer' => 'cus_test_1', 'livemode' => false, 'status' => 'paid', 'subscription' => 'sub_test_1', 'amount_paid' => 1999, 'currency' => 'usd',
            'lines' => ['data' => [['price' => ['id' => 'price_test_pro'], 'period' => ['end' => now()->addMonth()->timestamp]]]]];
    }

    private function webhook(string $id, string $type, array $object, bool $live = false)
    {
        $body = json_encode(['id' => $id, 'type' => $type, 'livemode' => $live, 'data' => ['object' => $object]]);
        $timestamp = time();
        $signature = 't='.$timestamp.',v1='.hash_hmac('sha256', $timestamp.'.'.$body, 'whsec_isolated_test');

        return $this->call('POST', '/stripe/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => $signature], $body);
    }

    public function test_only_signed_paid_invoice_and_current_subscription_enable_pro_and_duplicates_do_not_inflate_payments(): void
    {
        [$user] = $this->student();
        $user->forceFill(['stripe_id' => 'cus_test_1'])->save();
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('subscription')->andReturn($this->remoteSubscription());
        $gateway->shouldReceive('invoice')->andReturn($this->invoice());
        $this->app->instance(StripeGateway::class, $gateway);
        $this->webhook('evt_sub', 'customer.subscription.created', ['id' => 'sub_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->assertSame(BillingPlan::Trial, app(SubscriptionService::class)->plan($user->fresh()));
        $this->webhook('evt_paid', 'invoice.paid', ['id' => 'in_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->webhook('evt_paid', 'invoice.paid', ['id' => 'in_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->webhook('evt_alias', 'invoice.payment_succeeded', ['id' => 'in_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->assertSame(BillingPlan::Pro, app(SubscriptionService::class)->plan($user->fresh()));
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->getJson('/api/admin/billing/statistics')->assertOk()->assertJsonPath('verified_test_amount_paid', 1999)->assertJsonPath('paid_invoice_count', 1);
        $this->assertNotNull($user->fresh()->trial_ends_at);
        $this->assertSame(1, $user->notifications()->count());
    }

    public function test_out_of_order_subscription_uses_canonical_state_and_webhook_failures_are_retriable(): void
    {
        [$user] = $this->student();
        $user->forceFill(['stripe_id' => 'cus_test_1'])->save();
        $gateway = Mockery::mock(StripeGateway::class);
        $attempt = 0;
        $gateway->shouldReceive('subscription')->andReturnUsing(function () use (&$attempt) {
            if (++$attempt === 1) {
                throw new \RuntimeException('Transient provider error');
            }

            return $this->remoteSubscription('past_due');
        });
        $this->app->instance(StripeGateway::class, $gateway);
        $object = ['id' => 'sub_test_1', 'customer' => 'cus_test_1', 'status' => 'active'];
        $this->webhook('evt_retry', 'customer.subscription.updated', $object)->assertStatus(503);
        $this->assertDatabaseHas('billing_webhook_events', ['id' => 'evt_retry', 'status' => 'failed']);
        $this->webhook('evt_retry', 'customer.subscription.updated', $object)->assertOk();
        $this->assertDatabaseHas('subscriptions', ['stripe_id' => 'sub_test_1', 'stripe_status' => 'past_due']);
        $this->assertSame(BillingPlan::Trial, app(SubscriptionService::class)->plan($user->fresh()));
    }

    public function test_webhook_rejects_live_events_and_invalid_signatures(): void
    {
        $this->webhook('evt_live', 'invoice.paid', ['id' => 'in_test_1'], true)->assertForbidden();
        $this->postJson('/stripe/webhook', ['id' => 'evt_fake'])->assertStatus(400);
        $this->assertDatabaseCount('billing_webhook_events', 0);
    }

    public function test_checkout_is_coordinated_and_ignores_frontend_price_and_user_ids(): void
    {
        [$user] = $this->student();
        $gateway = Mockery::mock(StripeGateway::class);
        $session = ['id' => 'cs_test_owned', 'url' => 'https://checkout.stripe.com/c/pay/cs_test_owned', 'livemode' => false, 'customer' => 'cus_test_1', 'status' => 'open'];
        $gateway->shouldReceive('price')->twice()->andReturn(['id' => 'price_test_pro']);
        $gateway->shouldReceive('customer')->twice()->andReturn('cus_test_1');
        $gateway->shouldReceive('subscriptions')->twice()->andReturn([]);
        $gateway->shouldReceive('checkout')->once()->with('cus_test_1', Mockery::pattern('/^skillpath-checkout-/'))->andReturn($session);
        $gateway->shouldReceive('session')->once()->andReturn($session);
        $this->app->instance(StripeGateway::class, $gateway);
        $this->actingAs($user)->postJson('/api/billing/checkout', ['amount' => 1, 'price_id' => 'tampered', 'user_id' => 999])->assertOk()->assertJsonPath('session_id', 'cs_test_owned');
        $this->postJson('/api/billing/checkout')->assertOk()->assertJsonPath('session_id', 'cs_test_owned');
        $this->assertDatabaseCount('billing_checkout_operations', 1);
        $this->getJson('/api/billing/subscription?session_id=cs_test_other')->assertNotFound();
    }

    public function test_pending_subscription_cannot_create_another_checkout_or_restart_trial(): void
    {
        [$user] = $this->student();
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('price')->andReturn([]);
        $gateway->shouldReceive('customer')->andReturn('cus_test_1');
        $gateway->shouldReceive('subscriptions')->andReturn([$this->remoteSubscription('incomplete')]);
        $gateway->shouldNotReceive('checkout');
        $this->app->instance(StripeGateway::class, $gateway);
        $this->actingAs($user)->postJson('/api/billing/checkout')->assertConflict()->assertJsonPath('reason', 'payment_pending');
        $end = $user->trial_ends_at;
        app(TrialService::class)->start($user);
        $this->assertTrue($user->fresh()->trial_ends_at->equalTo($end));
    }

    public function test_configured_price_rejects_wrong_amount_currency_mode_and_interval(): void
    {
        $gateway = new StripeGateway;
        $price = ['livemode' => false, 'active' => true, 'unit_amount' => 1999, 'currency' => 'usd', 'recurring' => ['interval' => 'month', 'interval_count' => 1, 'usage_type' => 'licensed'], 'product' => ['active' => true]];
        $this->assertSame($price, $gateway->validatePrice($price));
        foreach ([['unit_amount' => 1], ['currency' => 'eur'], ['livemode' => true], ['active' => false], ['recurring' => ['interval' => 'year', 'interval_count' => 1]], ['product' => ['active' => false]]] as $bad) {
            try {
                $gateway->validatePrice(array_replace($price, $bad));
                $this->fail('Invalid price accepted');
            } catch (BillingDenied $e) {
                $this->assertSame('invalid_price', $e->reason);
            }
        }
    }

    public function test_paid_coverage_renewal_cancel_grace_and_expiry(): void
    {
        [$user] = $this->student();
        $user->forceFill(['trial_ends_at' => now()->subDay()])->save();
        $sub = $user->subscriptions()->create(['type' => 'default', 'stripe_id' => 'sub_paid', 'stripe_status' => 'active', 'stripe_price' => 'price_test_pro', 'quantity' => 1, 'ends_at' => now()->addMonth()]);
        $events = DB::table('billing_webhook_events');
        $events->insert(['id' => 'evt_coverage', 'type' => 'invoice.paid', 'status' => 'processed', 'test_mode' => true, 'user_id' => $user->id, 'subscription_id' => $sub->stripe_id, 'invoice_id' => 'in_paid', 'amount_paid' => 1999, 'currency' => 'usd', 'paid_through' => now()->addDay(), 'created_at' => now(), 'updated_at' => now()]);
        $service = app(SubscriptionService::class);
        $this->assertSame(BillingPlan::Pro, $service->plan($user->fresh()));
        $this->travel(2)->days();
        $this->assertSame(BillingPlan::Expired, $service->plan($user->fresh()));
        DB::table('billing_webhook_events')->where('id', 'evt_coverage')->update(['paid_through' => now()->addMonth()]);
        $this->assertSame(BillingPlan::Pro, $service->plan($user->fresh()));
        $user->load('subscriptions');
        $sub->update(['stripe_status' => 'past_due']);
        $this->assertSame(BillingPlan::Expired, $service->plan($user));
        $sub->update(['stripe_status' => 'active', 'ends_at' => now()->subSecond()]);
        $this->assertSame(BillingPlan::Expired, $service->plan($user->fresh()));
    }

    public function test_completed_checkout_can_be_replaced_after_terminal_subscription(): void
    {
        [$user] = $this->student();
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('price')->andReturn([]);
        $gateway->shouldReceive('customer')->andReturn('cus_test_1');
        $gateway->shouldReceive('subscriptions')->andReturn([$this->remoteSubscription('canceled')]);
        DB::table('billing_checkout_operations')->insert(['id' => 'operation', 'user_id' => $user->id, 'generation' => 1, 'stripe_session_id' => 'cs_test_old', 'created_at' => now(), 'updated_at' => now()]);
        $gateway->shouldReceive('session')->with('cs_test_old')->andReturn(['customer' => 'cus_test_1', 'status' => 'complete']);
        $gateway->shouldReceive('checkout')->once()->with('cus_test_1', 'skillpath-checkout-operation-2')->andReturn(['id' => 'cs_test_new', 'livemode' => false, 'url' => 'https://checkout.stripe.com/c/pay/cs_test_new']);
        $this->app->instance(StripeGateway::class, $gateway);
        $this->actingAs($user)->postJson('/api/billing/checkout')->assertOk()->assertJsonPath('session_id', 'cs_test_new');
        $this->assertDatabaseHas('billing_checkout_operations', ['user_id' => $user->id, 'generation' => 2]);
    }

    public function test_quota_resets_at_amman_midnight_and_expired_reservations_do_not_consume_it(): void
    {
        [$user,$lessons] = $this->student();
        config(['billing.trial.tutor_limit' => 1]);
        $this->travelTo(\Illuminate\Support\Carbon::parse('2026-12-04 20:59:00', 'UTC'));
        $user->tutorMessages()->create(['lesson_id' => $lessons[0]->id, 'role' => 'assistant', 'content' => 'Saved answer']);
        $usage = app(UsageLimitService::class);
        $this->assertSame(0, $usage->usage($user)['remaining']);
        $this->travel(2)->minutes();
        $this->assertSame(1, $usage->usage($user)['remaining']);
        $id = $usage->reserve($user);
        DB::table('tutor_usage_reservations')->where('id', $id)->update(['expires_at' => now()->subSecond()]);
        $this->assertSame(1, $usage->usage($user)['remaining']);
        try {
            $usage->assertActive($user, $id);
            $this->fail('Expired reservation accepted');
        } catch (BillingDenied $e) {
            $this->assertSame('tutor_reservation_expired', $e->reason);
        }
    }

    public function test_checkpoint_requires_unlocked_skill_and_trial_reminder_is_once(): void
    {
        [$user,$lessons] = $this->student();
        $access = app(EntitlementService::class);
        try {
            $access->checkpoint($user, $lessons[0]->skill_id);
            $this->fail('Locked checkpoint accepted');
        } catch (BillingDenied $e) {
            $this->assertSame('checkpoint_locked', $e->reason);
        }
        $access->unlock($user, $lessons[0]);
        $access->checkpoint($user, $lessons[0]->skill_id);
        $this->travel(6)->days();
        $this->artisan('billing:maintain')->assertSuccessful();
        $this->artisan('billing:maintain')->assertSuccessful();
        $this->assertSame(1, $user->notifications()->count());
    }

    public function test_failed_payment_preserves_trial_and_notifies_once_per_invoice(): void
    {
        [$user] = $this->student();
        $user->forceFill(['stripe_id' => 'cus_test_1'])->save();
        $end = $user->trial_ends_at;
        $invoice = $this->invoice();
        $invoice['status'] = 'open';
        $invoice['amount_paid'] = 0;
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('subscription')->andReturn($this->remoteSubscription('past_due'));
        $gateway->shouldReceive('invoice')->andReturn($invoice);
        $this->app->instance(StripeGateway::class, $gateway);
        $this->webhook('evt_failure_1', 'invoice.payment_failed', ['id' => 'in_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->webhook('evt_failure_2', 'invoice.payment_failed', ['id' => 'in_test_1', 'customer' => 'cus_test_1'])->assertOk();
        $this->assertSame(BillingPlan::Trial, app(SubscriptionService::class)->plan($user->fresh()));
        $this->assertTrue($user->fresh()->trial_ends_at->equalTo($end));
        $this->assertSame(1, $user->notifications()->count());
        $this->assertSame(0, DB::table('billing_webhook_events')->where('amount_paid', '>', 0)->count());
    }

    public function test_paid_checkout_return_is_informational_until_invoice_verification(): void
    {
        [$user] = $this->student();
        $user->forceFill(['stripe_id' => 'cus_test_1'])->save();
        DB::table('billing_checkout_operations')->insert(['id' => 'return-check', 'user_id' => $user->id, 'generation' => 1, 'stripe_session_id' => 'cs_test_return', 'created_at' => now(), 'updated_at' => now()]);
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('session')->andReturn(['customer' => 'cus_test_1', 'livemode' => false, 'status' => 'complete', 'payment_status' => 'paid',
            'amount_total' => 2099, 'currency' => 'usd']);
        $this->app->instance(StripeGateway::class, $gateway);
        $this->actingAs($user)->getJson('/api/billing/subscription?session_id=cs_test_return')->assertOk()
            ->assertJsonPath('checkout.payment_status', 'paid')
            ->assertJsonPath('checkout.amount_total', 2099)
            ->assertJsonPath('checkout.currency', 'usd')
            ->assertJsonPath('plan', 'free_trial');
        $this->assertDatabaseCount('billing_webhook_events', 0);
    }

    public function test_paid_checkout_reopens_its_receipt_and_can_recover_missing_invoice_sync(): void
    {
        [$user] = $this->student();
        $user->forceFill(['stripe_id' => 'cus_test_1'])->save();
        DB::table('billing_checkout_operations')->insert(['id' => 'paid-check', 'user_id' => $user->id, 'generation' => 1, 'stripe_session_id' => 'cs_test_paid', 'created_at' => now(), 'updated_at' => now()]);
        $subscription = $this->remoteSubscription() + ['latest_invoice' => 'in_test_1'];
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('price')->once()->andReturn([]);
        $gateway->shouldReceive('customer')->once()->andReturn('cus_test_1');
        $gateway->shouldReceive('subscriptions')->twice()->with('cus_test_1')->andReturn([$subscription]);
        $gateway->shouldReceive('session')->with('cs_test_paid')->andReturn([
            'customer' => 'cus_test_1', 'livemode' => false, 'status' => 'complete', 'payment_status' => 'paid', 'subscription' => 'sub_test_1',
        ]);
        $gateway->shouldReceive('subscription')->with('sub_test_1')->andReturn($subscription);
        $gateway->shouldReceive('invoice')->with('in_test_1')->andReturn($this->invoice());
        $gateway->shouldNotReceive('checkout');
        $this->app->instance(StripeGateway::class, $gateway);

        $this->actingAs($user)->postJson('/api/billing/checkout')->assertOk()->assertJsonPath('checkout_completed', true)->assertJsonPath('session_id', 'cs_test_paid');
        $this->postJson('/api/billing/reconcile', ['session_id' => 'cs_test_someone_else'])->assertNotFound();
        $this->postJson('/api/billing/reconcile', ['session_id' => 'cs_test_paid'])->assertNoContent();
        $this->postJson('/api/billing/reconcile', ['session_id' => 'cs_test_paid'])->assertNoContent();
        $this->getJson('/api/billing/subscription')->assertOk()->assertJsonPath('plan', 'pro');
        $this->assertDatabaseCount('billing_checkout_operations', 1);
        $this->assertSame(1, DB::table('billing_webhook_events')->whereNotNull('invoice_id')->count());
    }

    public function test_path_context_change_does_not_reset_distinct_lesson_allowance(): void
    {
        [$user,$lessons,$enrollment] = $this->student();
        $this->actingAs($user);
        foreach (array_slice($lessons, 0, 3) as $lesson) {
            $this->postJson('/api/student/lessons/'.$lesson->id.'/unlock')->assertOk();
        }
        $path = $enrollment->path->careerGoal->paths()->create(['title' => 'Second context', 'slug' => 'second-context']);
        $enrollment->update(['status' => 'paused']);
        $second = $user->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $second->pathItems()->create(['lesson_id' => $lessons[3]->id, 'sequence' => 1]);
        $this->postJson('/api/student/lessons/'.$lessons[3]->id.'/unlock')->assertForbidden()->assertJsonPath('reason', 'lesson_limit_reached');
        $this->assertDatabaseCount('trial_lesson_access', 3);
        $this->assertDatabaseCount('path_items',5);
    }
}
