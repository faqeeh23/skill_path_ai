<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Path;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CurriculumTemplateTest extends TestCase
{
    use RefreshDatabase;

    public function test_path_technology_icons_follow_the_saved_template_across_the_catalog(): void
    {
        $goal = CareerGoal::create(['name' => 'Full-stack developer', 'slug' => 'full-stack-developer']);
        $skill = Skill::create(['name' => 'CSS', 'slug' => 'css', 'icon_url' => 'https://example.test/css.svg']);
        $expected = [
            'angular-path' => ['angular', 'dotnet'],
            'mern-path' => ['mongodb', 'express', 'react', 'node'],
            'custom-path' => [],
        ];
        $templates = ['angular-path' => 'full-stack-dotnet-angular', 'mern-path' => 'full-stack-mern'];

        foreach ($expected as $slug => $keys) {
            $path = $goal->paths()->create([
                'title' => 'Renamed '.$slug, 'slug' => $slug, 'is_active' => true,
                'template_slug' => $templates[$slug] ?? null,
                'template_version' => isset($templates[$slug]) ? 1 : null,
            ]);
            $path->skills()->attach($skill, ['importance_score' => .8, 'target_mastery' => .8, 'is_required' => true]);
            $this->getJson('/api/catalog/paths/'.$slug)->assertOk()->assertJsonPath('technology_keys', $keys);
        }

        $public = $this->getJson('/api/catalog/paths')->assertOk()->json('data');
        $admin = $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->getJson('/api/admin/paths')->assertOk()->json('data');

        ksort($expected);
        foreach ([$public, $admin] as $paths) {
            $bySlug = array_column($paths, 'technology_keys', 'slug');
            ksort($bySlug);
            $this->assertSame($expected, $bySlug);
        }
    }

    public function test_import_reuses_renamed_records_and_keeps_existing_paths(): void
    {
        $goal = CareerGoal::create(['name' => 'Web developer', 'slug' => 'full-stack-developer']);
        $skill = Skill::create(['name' => 'React programming', 'slug' => 'react']);
        $path = $goal->paths()->create(['title' => 'Existing path', 'slug' => 'existing-path']);
        $path->skills()->attach($skill->id, ['importance_score' => 0.7, 'target_mastery' => 0.8]);
        $enrollment = User::factory()->create()->enrollments()->create(['path_id' => $path->id]);

        $this->artisan('skill-catalog:import')->assertSuccessful();
        $counts = [Skill::count(), CareerGoal::count()];
        $skill->refresh()->update(['name' => 'React foundations', 'slug' => 'react-foundations']);
        $this->artisan('skill-catalog:import')->assertSuccessful();

        $this->assertSame($counts, [Skill::count(), CareerGoal::count()]);
        $this->assertDatabaseHas('career_goals', ['id' => $goal->id, 'name' => 'Web developer', 'catalog_key' => 'full-stack-developer']);
        $this->assertDatabaseHas('skills', ['id' => $skill->id, 'name' => 'React foundations', 'catalog_key' => 'react']);
        $this->assertSame($skill->id, Skill::where('catalog_key', 'react-hooks')->firstOrFail()->parent_id);
        $this->assertDatabaseHas('path_skills', ['path_id' => $path->id, 'skill_id' => $skill->id, 'sequence' => null]);
        $this->assertDatabaseHas('enrollments', ['id' => $enrollment->id, 'path_id' => $path->id]);
        $this->assertSame(1, Path::count());
    }

    public function test_catalog_labels_update_existing_templates_without_overwriting_custom_labels(): void
    {
        $goal = CareerGoal::create(['name' => 'Full-stack developer', 'slug' => 'full-stack-developer']);
        $git = Skill::create(['name' => 'Git and collaboration', 'slug' => 'other-git']);
        $git->forceFill(['catalog_key' => 'git'])->save();
        $commits = Skill::create(['name' => 'Git commits and history', 'slug' => 'existing-commits', 'parent_id' => $git->id]);
        $commits->forceFill(['catalog_key' => 'git-basics'])->save();
        $recovery = Skill::create(['name' => 'Custom recovery', 'slug' => 'git-recovery', 'parent_id' => $git->id]);
        $recovery->forceFill(['catalog_key' => 'git-recovery'])->save();

        $templatePath = $goal->paths()->create(['title' => 'Template', 'slug' => 'existing-template']);
        $templatePath->forceFill(['template_slug' => 'full-stack-web-development', 'template_version' => 1])->save();
        $manualPath = $goal->paths()->create(['title' => 'Manual', 'slug' => 'manual-path']);
        $record = ['stage' => 'Web fundamentals', 'sequence' => 1, 'importance_score' => .7, 'target_mastery' => .8];
        $templatePath->skills()->attach($commits->id, $record);
        $templatePath->skills()->attach($recovery->id, array_replace($record, ['stage' => 'Custom module', 'sequence' => 2]));
        $manualPath->skills()->attach($commits->id, $record);

        $update = require database_path('migrations/2026_12_01_173500_simplify_catalog_labels.php');
        $update->up();
        $update->up();

        $this->assertSame('Git', $git->fresh()->name);
        $this->assertSame('Commits & History', $commits->fresh()->name);
        $this->assertSame('existing-commits', $commits->fresh()->slug);
        $this->assertSame('Custom recovery', $recovery->fresh()->name);
        $this->assertDatabaseHas('path_skills', ['path_id' => $templatePath->id, 'skill_id' => $commits->id, 'stage' => 'Git', 'sequence' => 1]);
        $this->assertDatabaseHas('path_skills', ['path_id' => $templatePath->id, 'skill_id' => $recovery->id, 'stage' => 'Custom module', 'sequence' => 2]);
        $this->assertDatabaseHas('path_skills', ['path_id' => $manualPath->id, 'stage' => 'Web fundamentals']);

        $update->down();

        $this->assertSame('Git commits and history', $commits->fresh()->name);
        $this->assertDatabaseHas('path_skills', ['path_id' => $templatePath->id, 'skill_id' => $commits->id, 'stage' => 'Web fundamentals']);
    }

    public function test_admin_can_save_a_complete_template_as_a_draft(): void
    {
        $this->getJson('/api/admin/path-templates')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/api/admin/path-templates')->assertForbidden();
        $this->artisan('skill-catalog:import')->assertSuccessful();

        $templates = $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->getJson('/api/admin/path-templates')->assertOk()->assertJsonCount(10)->json();
        $template = collect($templates)->firstWhere('id', 'full-stack-web-development');
        $this->assertTrue($template['available']);
        $this->assertGreaterThan(100, count($template['skills']));
        $payload = [
            'title' => $template['title'],
            'description' => $template['description'],
            'career_goal_id' => $template['career_goal_id'],
            'template_slug' => $template['id'],
            'template_version' => $template['version'],
            'is_active' => false,
            'skills' => $template['skills'],
        ];
        $this->postJson('/api/admin/paths', array_replace($payload, ['skills' => array_slice($template['skills'], 1)]))
            ->assertUnprocessable()->assertJsonValidationErrors('skills');
        $this->assertDatabaseCount('paths', 0);

        $response = $this->postJson('/api/admin/paths', $payload)->assertCreated()
            ->assertJsonPath('template_slug', $template['id'])
            ->assertJsonPath('template_version', $template['version'])
            ->assertJsonPath('is_active', false)
            ->assertJsonCount(count($template['skills']), 'skills')
            ->assertJsonPath('skills.0.id', $template['skills'][0]['id'])
            ->assertJsonPath('skills.0.pivot.sequence', 1)
            ->assertJsonPath('skills.0.pivot.stage', $template['skills'][0]['stage']);

        $optional = collect($template['skills'])->firstWhere('is_required', false);
        $this->assertDatabaseHas('path_skills', ['path_id' => $response->json('id'), 'skill_id' => $optional['id'], 'is_required' => false]);
        $publicUrl = '/api/catalog/paths/'.$response->json('slug');
        $adminUrl = '/api/admin/paths/'.$response->json('id');
        $this->getJson($publicUrl)->assertNotFound();

        $otherGoal = CareerGoal::where('catalog_key', 'frontend-developer')->firstOrFail();
        $this->putJson($adminUrl, array_replace($payload, ['career_goal_id' => $otherGoal->id]))
            ->assertUnprocessable()->assertJsonValidationErrors('career_goal_id');
        $this->putJson($adminUrl, array_replace($payload, ['is_active' => true]))->assertOk()
            ->assertJsonPath('career_goal_id', $template['career_goal_id']);
        $this->getJson($publicUrl)->assertOk()
            ->assertJsonPath('career_goal.id', $template['career_goal_id'])
            ->assertJsonPath('curriculum.0.title', $template['skills'][0]['stage'])
            ->assertJsonPath('curriculum.0.skills.0.id', $template['skills'][0]['id'])
            ->assertJsonMissingPath('curriculum.0.skills.0.pivot');

        $student = User::factory()->create();
        $outside = Skill::where('catalog_key', 'angular-signals')->firstOrFail();
        $student->skills()->attach($outside->id, ['mastery_score' => 0, 'updated_at' => now()]);
        $this->actingAs($student)->putJson('/api/student/paths/'.$response->json('slug'))->assertNoContent();
        $profile = $this->getJson('/api/student/skills')->assertOk()
            ->assertJsonPath('path.career_goal.id', $template['career_goal_id'])
            ->assertJsonPath('skills.0.id', $template['skills'][0]['id'])
            ->assertJsonPath('skills.0.is_required', true)
            ->assertJsonPath('skills.0.mastery_score', null)
            ->json('skills');
        $this->assertNull(collect($profile)->firstWhere('id', $outside->id)['is_required']);
        $this->assertSame('0.0000', collect($profile)->firstWhere('id', $outside->id)['mastery_score']);
    }

    public function test_manual_paths_require_assessable_skills_and_respect_prerequisites(): void
    {
        $this->artisan('skill-catalog:import')->assertSuccessful();
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $goal = CareerGoal::where('catalog_key', 'backend-developer')->firstOrFail();
        $ids = Skill::whereIn('catalog_key', ['sql', 'sql-modeling', 'sql-select', 'sql-joins'])->pluck('id', 'catalog_key');

        $this->getJson('/api/admin/skill-options')->assertOk()->assertJsonFragment(['id' => $ids['sql']]);
        $assignable = $this->getJson('/api/admin/skill-options?assignable=1')->assertOk()->json();
        $this->assertNotContains($ids['sql'], array_column($assignable, 'id'));
        $join = collect($assignable)->firstWhere('id', $ids['sql-joins']);
        $this->assertSame('Joins', $join['name']);
        $this->assertSame(['id' => $ids['sql'], 'name' => 'SQL'], $join['parent']);

        $assignment = fn ($key, $required = true) => [
            'id' => $ids[$key], 'importance_score' => .8, 'target_mastery' => .8, 'is_required' => $required,
        ];
        $save = fn (array $skills) => $this->postJson('/api/admin/paths', [
            'title' => 'SQL backend fundamentals', 'career_goal_id' => $goal->id, 'is_active' => true, 'skills' => $skills,
        ]);
        $missing = array_replace($assignment('sql-modeling'), ['id' => Skill::max('id') + 1]);
        $save([$assignment('sql-modeling'), $missing])->assertUnprocessable()->assertJsonValidationErrors('skills.1.id');
        $save([$assignment('sql')])->assertUnprocessable()->assertJsonValidationErrors('skills');
        $save([$assignment('sql-joins')])->assertUnprocessable()->assertJsonValidationErrors('skills');
        $save([$assignment('sql-modeling', false)])->assertUnprocessable()->assertJsonValidationErrors('skills');
        $save([$assignment('sql-modeling'), $assignment('sql-joins'), $assignment('sql-select')])
            ->assertUnprocessable()->assertJsonValidationErrors('skills');

        $save([
            $assignment('sql-modeling') + ['stage' => 'Database design'],
            $assignment('sql-select') + ['stage' => 'Query basics'],
            $assignment('sql-joins') + ['stage' => 'Database design'],
        ])->assertCreated();
        $this->getJson('/api/catalog/paths/sql-backend-fundamentals')->assertOk()
            ->assertJsonPath('curriculum.0.skills.0.id', $ids['sql-modeling'])
            ->assertJsonPath('curriculum.1.skills.0.id', $ids['sql-select'])
            ->assertJsonPath('curriculum.2.skills.0.id', $ids['sql-joins']);

        $optionalOnly = $goal->paths()->create(['title' => 'An elective', 'slug' => 'an-elective', 'is_active' => true]);
        $optionalOnly->skills()->attach($ids['sql-modeling'], ['is_required' => false]);
        $this->getJson('/api/catalog/paths/an-elective')->assertNotFound();
    }
}
