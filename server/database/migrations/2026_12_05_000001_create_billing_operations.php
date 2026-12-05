<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('billing_eligible_at')->nullable();
            $table->timestamp('trial_started_at')->nullable();
        });
        Schema::create('trial_lesson_access', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lesson_id')->constrained()->restrictOnDelete();
            $table->timestamp('created_at');
            $table->unique(['user_id', 'lesson_id']);
        });
        Schema::create('tutor_usage_reservations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('usage_date');
            $table->string('status', 16);
            $table->timestamp('expires_at');
            $table->timestamps();
            $table->index(['user_id', 'usage_date', 'status']);
        });
        Schema::create('billing_checkout_operations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('generation')->default(1);
            $table->string('stripe_session_id')->nullable()->unique();
            $table->timestamps();
        });
        Schema::create('billing_webhook_events', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type');
            $table->string('status', 20);
            $table->boolean('test_mode');
            $table->string('subscription_id')->nullable()->index();
            $table->string('invoice_id')->nullable()->index();
            $table->bigInteger('amount_paid')->nullable();
            $table->string('currency', 3)->nullable();
            $table->timestamp('paid_through')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['billing_webhook_events', 'billing_checkout_operations', 'tutor_usage_reservations', 'trial_lesson_access'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['billing_eligible_at', 'trial_started_at']));
    }
};
