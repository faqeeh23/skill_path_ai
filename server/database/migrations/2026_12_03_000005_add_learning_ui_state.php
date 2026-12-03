<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tutor_messages', fn (Blueprint $t) => $t->json('sources')->nullable());
        Schema::table('quiz_submissions', function (Blueprint $t) {
            $t->json('draft_answers')->nullable();
            $t->unsignedInteger('draft_revision')->default(0);
        });
        Schema::create('notifications', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->string('type');
            $t->morphs('notifiable');
            $t->text('data');
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::table('tutor_messages', fn (Blueprint $t) => $t->dropColumn('sources'));
        Schema::table('quiz_submissions', fn (Blueprint $t) => $t->dropColumn(['draft_answers', 'draft_revision']));
    }
};
