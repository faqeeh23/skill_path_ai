<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('path_instructors', function (Blueprint $table) {
            $table->foreignId('path_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['path_id', 'user_id']);
        });
        Schema::create('quiz_generation_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('skill_id')->constrained()->restrictOnDelete();
            $table->string('status', 20)->default('queued');
            $table->foreignId('quiz_id')->nullable()->constrained()->nullOnDelete();
            $table->string('error', 1000)->nullable();
            $table->timestamps();
            $table->index(['user_id', 'skill_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_generation_requests');
        Schema::dropIfExists('path_instructors');
    }
};
