<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quiz_generation_requests', function (Blueprint $table) {
            $table->unsignedTinyInteger('question_count')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('quiz_generation_requests', function (Blueprint $table) {
            $table->dropColumn('question_count');
        });
    }
};
