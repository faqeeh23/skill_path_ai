<?php

use App\Services\CurriculumCatalog;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('skill-catalog:import', function (CurriculumCatalog $catalog) {
    $counts = $catalog->import();

    $this->info("Catalog ready: {$counts['goals']} career goals, {$counts['skills']} skills and groups, {$counts['prerequisites']} prerequisites.");
})->purpose('Import the shared skill catalog without changing published or draft paths');

Schedule::command('assessments:finalize-expired')->everyMinute()->withoutOverlapping();

Schedule::command('billing:maintain --reconcile')->hourly()->withoutOverlapping();
