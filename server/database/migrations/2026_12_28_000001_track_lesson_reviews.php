<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('lessons', function (Blueprint $table) {
            // Reviewed drafts stay private under the existing publication constraint.
            $table->timestamp('review_submitted_at')->nullable();
            $table->text('review_feedback')->nullable();
            // Existing drafts and admin-authored records keep the original direct review workflow.
            $table->boolean('review_required')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('lessons', function (Blueprint $table) {
            $table->dropColumn(['review_submitted_at', 'review_feedback', 'review_required']);
        });
    }
};
