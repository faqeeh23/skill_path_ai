<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quiz_generation_requests', function (Blueprint $table) {
            $table->foreignId('skill_id')->nullable()->change();
            $table->foreignId('path_id')->nullable()->constrained()->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        \Illuminate\Support\Facades\DB::table('quiz_generation_requests')->whereNull('skill_id')->delete();
        Schema::table('quiz_generation_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('path_id');
            $table->foreignId('skill_id')->nullable(false)->change();
        });
    }
};
