<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('lessons', fn (Blueprint $t) => $t->unsignedTinyInteger('transcription_progress')->nullable());
    }

    public function down(): void
    {
        Schema::table('lessons', fn (Blueprint $t) => $t->dropColumn('transcription_progress'));
    }
};
