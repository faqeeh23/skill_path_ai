<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void { Schema::table('lessons', function (Blueprint $table) { $table->string('processing_stage', 30)->nullable(); $table->text('processing_error')->nullable(); }); }
    public function down(): void { Schema::table('lessons', fn (Blueprint $table) => $table->dropColumn(['processing_stage', 'processing_error'])); }
};
