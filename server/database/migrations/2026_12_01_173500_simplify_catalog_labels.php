<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $this->renameLabels(false);
    }

    public function down(): void
    {
        $this->renameLabels(true);
    }

    private function renameLabels(bool $restore): void
    {
        $labels = json_decode(
            file_get_contents(__DIR__.'/data/2026_12_01_curriculum_labels.json'),
            true,
            flags: JSON_THROW_ON_ERROR,
        );

        DB::transaction(function () use ($labels, $restore) {
            $skills = DB::table('skills')->whereNotNull('catalog_key')->lockForUpdate()
                ->get(['id', 'catalog_key', 'name'])->keyBy('catalog_key');

            foreach ($labels['skills'] as $key => $names) {
                [$previous, $next] = $restore ? array_reverse($names) : $names;
                $skill = $skills->get($key);
                if ($skill?->name === $previous) {
                    DB::table('skills')->where('id', $skill->id)->update(['name' => $next]);
                }
            }

            $skillIds = $skills->pluck('id', 'catalog_key');
            foreach ($labels['modules'] as $module) {
                [$previous, $next] = $restore ? array_reverse($module['titles']) : $module['titles'];
                $ids = $skillIds->only($module['skills'])->values();
                if ($ids->isEmpty()) {
                    continue;
                }

                $paths = DB::table('paths')->select('id')
                    ->whereIn('template_slug', $module['templates'])->where('template_version', 1);
                $assignments = DB::table('path_skills')->whereIn('path_id', $paths)
                    ->whereIn('skill_id', $ids)->where('stage', $previous)->lockForUpdate()
                    ->get(['path_id', 'skill_id', 'stage'])->whereStrict('stage', $previous)->groupBy('path_id');

                foreach ($assignments as $pathId => $rows) {
                    DB::table('path_skills')->where('path_id', $pathId)
                        ->whereIn('skill_id', $rows->pluck('skill_id'))->update(['stage' => $next]);
                }
            }
        }, 3);
    }
};
