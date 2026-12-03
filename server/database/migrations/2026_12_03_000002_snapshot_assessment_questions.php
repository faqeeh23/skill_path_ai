<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quiz_submissions', fn (Blueprint $table) => $table->json('question_snapshot')->nullable());
    }

    public function down(): void
    {
        Schema::table('quiz_submissions', fn (Blueprint $table) => $table->dropColumn('question_snapshot'));
    }
};
