<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->unsignedInteger('proposal_revision')->default(0);
            $table->string('ai_review_status', 20)->default('unavailable');
            $table->json('ai_review')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('projects', fn (Blueprint $table) => $table->dropColumn(['proposal_revision', 'ai_review_status', 'ai_review']));
    }
};
