<?php

namespace App\Services;

use App\Models\CareerGoal;
use App\Models\Skill;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use RuntimeException;

class CurriculumCatalog
{
    private ?array $catalog = null;

    public function templates(): array
    {
        $data = $this->data();
        $goals = CareerGoal::whereNotNull('catalog_key')->pluck('id', 'catalog_key');
        $skills = Skill::whereNotNull('catalog_key')->pluck('id', 'catalog_key');
        $templates = [];

        foreach ($data['learning_paths'] as $template) {
            $goal = $goals->get($template['career_goal_slug']);
            $assignments = [];
            $available = $goal !== null;

            foreach ($template['stages'] as $stage) {
                foreach ($stage['skills'] as $skill) {
                    $id = $skills->get($skill['skill_slug']);
                    $available = $available && $id !== null;
                    $assignments[] = [
                        'id' => $id,
                        'stage' => $stage['title'],
                        'is_required' => $skill['required'],
                        'importance_score' => $skill['importance_score'],
                        'target_mastery' => $skill['target_mastery'],
                    ];
                }
            }

            $templates[] = [
                'id' => $template['slug'],
                'title' => $template['title'],
                'description' => $template['description'],
                'career_goal_id' => $goal,
                'version' => $template['curriculum_version'],
                'available' => $available,
                'skills' => $available ? $assignments : [],
            ];
        }

        return $templates;
    }

    public function groupKeys(): array
    {
        return collect($this->data()['skills'])->where('kind', 'group')->pluck('slug')->all();
    }

    public function template(string $slug): ?array
    {
        return collect($this->data()['learning_paths'])->firstWhere('slug', $slug);
    }

    public function technologyKeys(?string $templateSlug): array
    {
        return $templateSlug === null ? [] : ($this->template($templateSlug)['technology_keys'] ?? []);
    }

    public function import(): array
    {
        $data = $this->data();

        return DB::transaction(function () use ($data) {
            $goals = [];
            foreach ($data['career_goals'] as $goal) {
                $goals[$goal['slug']] = $this->importRecord(new CareerGoal, $goal['slug'], [
                    'name' => $goal['name'],
                    'description' => $goal['description'],
                ]);
            }

            $skills = [];
            foreach ($data['skills'] as $skill) {
                $parent = $skill['parent_slug'];
                if ($parent !== null && ! isset($skills[$parent])) {
                    throw new RuntimeException("The catalog lists a skill before its parent: {$skill['slug']}.");
                }
                $skills[$skill['slug']] = $this->importRecord(new Skill, $skill['slug'], [
                    'name' => $skill['name'],
                    'parent_id' => $parent === null ? null : $skills[$parent],
                ]);
            }

            $links = [];
            foreach ($data['skills'] as $skill) {
                foreach ($skill['prerequisite_slugs'] ?? [] as $prerequisite) {
                    if (! isset($skills[$prerequisite]) || $prerequisite === $skill['slug']) {
                        throw new RuntimeException("Invalid prerequisite for {$skill['slug']}.");
                    }
                    $links[] = ['skill_id' => $skills[$skill['slug']], 'prerequisite_skill_id' => $skills[$prerequisite]];
                }
            }
            if ($links !== []) {
                DB::table('skill_prerequisites')->upsert($links, ['skill_id', 'prerequisite_skill_id'], ['skill_id']);
            }

            return ['goals' => count($goals), 'skills' => count($skills), 'prerequisites' => count($links)];
        }, 3);
    }

    private function importRecord(Model $model, string $key, array $fields): int
    {
        $record = $model->newQuery()->where('catalog_key', $key)->lockForUpdate()->first()
            ?? $model->newQuery()->where('slug', $key)->lockForUpdate()->first()
            ?? $model->newInstance($fields + ['slug' => $key]);

        if ($record->catalog_key !== null && $record->catalog_key !== $key) {
            throw new RuntimeException("The catalog key {$key} conflicts with an existing record.");
        }
        if ($record->catalog_key === null) {
            $record->forceFill(['catalog_key' => $key])->saveOrFail();
        }

        return $record->getKey();
    }

    private function data(): array
    {
        if ($this->catalog === null) {
            $data = json_decode(File::get(database_path('skill-catalog.json')), true, flags: JSON_THROW_ON_ERROR);
            if (($data['schema_version'] ?? null) !== 1
                || ! isset($data['career_goals'], $data['skills'], $data['learning_paths'])) {
                throw new RuntimeException('The curriculum catalog has an unsupported schema.');
            }
            $this->catalog = $data;
        }

        return $this->catalog;
    }
}
