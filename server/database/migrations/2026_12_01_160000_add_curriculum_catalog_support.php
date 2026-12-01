<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('career_goals', function (Blueprint $table) {
            $table->string('catalog_key', 100)->nullable()->unique();
        });

        Schema::table('skills', function (Blueprint $table) {
            $table->string('catalog_key', 150)->nullable()->unique();
        });

        Schema::create('skill_prerequisites', function (Blueprint $table) {
            $table->foreignId('skill_id')->constrained('skills')->cascadeOnDelete();
            $table->foreignId('prerequisite_skill_id')->constrained('skills')->cascadeOnDelete();
            $table->primary(['skill_id', 'prerequisite_skill_id']);
        });

        Schema::table('paths', function (Blueprint $table) {
            $table->string('template_slug')->nullable();
            $table->unsignedInteger('template_version')->nullable();
        });

        Schema::table('path_skills', function (Blueprint $table) {
            $table->unsignedInteger('sequence')->nullable();
            $table->string('stage', 120)->nullable();
            $table->boolean('is_required')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('path_skills', function (Blueprint $table) {
            $table->dropColumn(['sequence', 'stage', 'is_required']);
        });

        Schema::table('paths', function (Blueprint $table) {
            $table->dropColumn(['template_slug', 'template_version']);
        });

        Schema::dropIfExists('skill_prerequisites');

        Schema::table('skills', function (Blueprint $table) {
            $table->dropUnique(['catalog_key']);
            $table->dropColumn('catalog_key');
        });

        Schema::table('career_goals', function (Blueprint $table) {
            $table->dropUnique(['catalog_key']);
            $table->dropColumn('catalog_key');
        });
    }
};
