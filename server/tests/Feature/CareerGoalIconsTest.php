<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Skill;
use App\Models\User;
use App\Services\CloudinaryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Mockery\MockInterface;
use RuntimeException;
use Tests\TestCase;

class CareerGoalIconsTest extends TestCase
{
    use RefreshDatabase;

    private const ENDPOINT = '/api/admin/career-goals';
    private const REACT_ICON = 'react/react-original.svg';
    private const LARAVEL_ICON = 'laravel/laravel-original.svg';
    private const BASE_URL = 'https://cdn.jsdelivr.net/npm/devicon@2.18.0/icons/';

    public function test_one_career_goal_can_keep_multiple_library_logos(): void
    {
        $this->mock(CloudinaryService::class);
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $keys = [self::LARAVEL_ICON, self::REACT_ICON];
        $response = $this->postJson(self::ENDPOINT, [
            'name' => 'Full Stack Developer',
            'icon_mode' => 'library',
            'icon_keys' => $keys,
        ])->assertCreated()->assertJsonPath('icon_url', self::BASE_URL.$keys[0])
            ->assertJsonPath('library_icons.0.key', $keys[0])
            ->assertJsonPath('library_icons.1.url', self::BASE_URL.$keys[1]);

        $url = self::ENDPOINT.'/'.$response->json('id');
        $this->putJson($url, ['name' => 'Full Stack Developer', 'icon_mode' => 'keep'])
            ->assertOk()->assertJsonCount(2, 'library_icons');
        $this->putJson($url, ['name' => 'Full Stack Developer', 'icon_mode' => 'library', 'icon_keys' => ['unknown']])
            ->assertUnprocessable()->assertJsonValidationErrors('icon_keys');
        $this->putJson($url, ['name' => 'Full Stack Developer', 'icon_mode' => 'remove'])
            ->assertOk()->assertJsonPath('icon_url', null)->assertJsonPath('library_icons', null);
    }

    public function test_saved_goal_icons_are_available_in_catalog_and_student_paths(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $goal = CareerGoal::create(['name' => 'Full Stack Developer', 'slug' => 'full-stack-developer']);
        $path = $goal->paths()->create([
            'title' => 'Full Stack with React', 'slug' => 'full-stack-with-react', 'is_active' => true,
        ]);
        $skill = Skill::create(['name' => 'React Hooks', 'slug' => 'react-hooks']);
        $path->skills()->attach($skill->id);

        $icons = [self::LARAVEL_ICON, self::REACT_ICON];
        $this->actingAs($admin)->post(self::ENDPOINT.'/'.$goal->id, [
            '_method' => 'PUT', 'name' => $goal->name, 'icon_mode' => 'library', 'icon_keys' => $icons,
        ], ['Accept' => 'application/json'])->assertOk();

        $this->getJson('/api/catalog/goals')->assertOk()
            ->assertJsonPath('0.icon_url', self::BASE_URL.self::LARAVEL_ICON)
            ->assertJsonPath('0.library_icons.1.key', self::REACT_ICON)
            ->assertJsonMissingPath('0.icon_public_id');
        $this->getJson('/api/catalog/paths')->assertOk()
            ->assertJsonPath('data.0.career_goal.library_icons.1.url', self::BASE_URL.self::REACT_ICON);
        $this->getJson('/api/catalog/paths/'.$path->slug)->assertOk()
            ->assertJsonPath('career_goal.library_icons.0.key', self::LARAVEL_ICON);
        $this->getJson('/api/admin/paths/'.$path->id)->assertOk()
            ->assertJsonPath('career_goal.library_icons.1.key', self::REACT_ICON);

        $student = User::factory()->create();
        $student->enrollments()->create(['path_id' => $path->id]);
        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('path.career_goal.library_icons.1.key', self::REACT_ICON);
        $this->getJson('/api/student/paths')->assertOk()
            ->assertJsonPath('enrollments.0.path.career_goal.library_icons.1.key', self::REACT_ICON);
        $this->getJson('/api/student/skills')->assertOk()
            ->assertJsonPath('path.career_goal.library_icons.1.key', self::REACT_ICON);
    }

    public function test_career_goal_name_collisions_have_a_clear_error_and_edits_can_keep_their_name(): void
    {
        $this->mock(CloudinaryService::class);
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $goal = CareerGoal::create(['name' => 'Frontend Developer', 'slug' => 'frontend-developer']);
        $duplicate = ['name' => 'frontend developer', 'icon_mode' => 'keep'];

        $this->postJson(self::ENDPOINT, $duplicate)->assertUnprocessable()
            ->assertJsonPath('errors.slug.0', 'A career goal with this or a similar name already exists. Choose a different name.');
        $this->putJson(self::ENDPOINT.'/'.$goal->id, $duplicate)->assertOk()
            ->assertJsonPath('slug', 'frontend-developer');
    }

    public function test_admin_can_create_and_switch_icon_sources(): void
    {
        $this->mock(CloudinaryService::class, function (MockInterface $mock) {
            $mock->shouldReceive('uploadImage')->twice()->andReturn(
                ['url' => 'https://example.test/old.png', 'public_id' => 'old-icon'],
                ['url' => 'https://example.test/new.png', 'public_id' => 'new-icon'],
            );
            $mock->shouldReceive('deleteImage')->once()->with('old-icon');
            $mock->shouldReceive('deleteImage')->once()->with('new-icon');
        });
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $this->postJson(self::ENDPOINT, ['name' => 'No icon', 'icon_mode' => 'keep'])
            ->assertCreated()->assertJsonPath('icon_url', null);
        $this->postJson(self::ENDPOINT, ['name' => 'Library', 'icon_mode' => 'library', 'icon_key' => self::REACT_ICON])
            ->assertCreated()->assertJsonPath('icon_url', self::BASE_URL.self::REACT_ICON);
        $file = fn () => UploadedFile::fake()->create('icon.png', 5, 'image/png');
        $goal = $this->post(self::ENDPOINT, ['name' => 'Custom', 'icon_mode' => 'upload', 'icon' => $file()], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('icon_url', 'https://example.test/old.png')->assertJsonMissingPath('icon_public_id');
        $url = self::ENDPOINT.'/'.$goal->json('id');

        $this->putJson($url, ['name' => 'Renamed', 'icon_mode' => 'keep'])
            ->assertOk()->assertJsonPath('icon_url', 'https://example.test/old.png');
        foreach ([self::REACT_ICON, self::LARAVEL_ICON] as $key) {
            $this->putJson($url, ['name' => 'Renamed', 'icon_mode' => 'library', 'icon_key' => $key])
                ->assertOk()->assertJsonPath('icon_url', self::BASE_URL.$key)->assertJsonMissingPath('icon_public_id');
            $this->assertDatabaseHas('career_goals', ['id' => $goal->json('id'), 'icon_public_id' => null]);
        }
        $this->post($url, ['_method' => 'PUT', 'name' => 'Renamed', 'icon_mode' => 'upload', 'icon' => $file()], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('icon_url', 'https://example.test/new.png')->assertJsonMissingPath('icon_public_id');
        $this->putJson($url, ['name' => 'Renamed', 'icon_mode' => 'remove'])
            ->assertOk()->assertJsonPath('icon_url', null);
    }

    public function test_invalid_icons_and_failed_upload_preserve_the_saved_icon(): void
    {
        $this->mock(CloudinaryService::class, function (MockInterface $mock) {
            $mock->shouldReceive('uploadImage')->once()->andThrow(new RuntimeException('Simulated upload failure'));
            $mock->shouldNotReceive('deleteImage');
        });
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $goal = CareerGoal::create([
            'name' => 'Existing', 'slug' => 'existing',
            'icon_url' => 'https://example.test/original.png', 'icon_public_id' => 'original',
        ]);
        $url = self::ENDPOINT.'/'.$goal->id;

        $this->putJson($url, ['name' => 'Existing', 'icon_mode' => 'library', 'icon_key' => 'unknown'])
            ->assertUnprocessable()->assertJsonValidationErrors('icon_key');
        $this->putJson($url, ['name' => 'Existing', 'icon_mode' => 'unknown'])
            ->assertUnprocessable()->assertJsonValidationErrors('icon_mode');
        $this->putJson($url, ['name' => 'Existing', 'icon_mode' => 'keep', 'icon_url' => 'https://example.test/untrusted.svg'])
            ->assertUnprocessable()->assertJsonValidationErrors('icon_url');
        $this->post($url, [
            '_method' => 'PUT', 'name' => 'Changed', 'icon_mode' => 'upload',
            'icon' => UploadedFile::fake()->create('icon.png', 5, 'image/png'),
        ], ['Accept' => 'application/json'])->assertServerError();
        $this->assertSame('original', $goal->fresh()->icon_public_id);
        $this->assertSame('Existing', $goal->fresh()->name);
    }

    public function test_failed_database_update_cleans_up_the_new_image_and_keeps_the_old_one(): void
    {
        $this->mock(CloudinaryService::class, function (MockInterface $mock) {
            $mock->shouldReceive('uploadImage')->once()->andReturn([
                'url' => 'https://example.test/new.png', 'public_id' => 'new-icon',
            ]);
            $mock->shouldReceive('deleteImage')->once()->with('new-icon');
        });
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $goal = CareerGoal::create(['name' => 'Existing', 'slug' => 'existing', 'icon_public_id' => 'original']);
        CareerGoal::updating(static function (CareerGoal $record): void {
            if ($record->slug === 'fail-save') {
                throw new RuntimeException('Simulated persistence failure');
            }
        });

        $this->post(self::ENDPOINT.'/'.$goal->id, [
            '_method' => 'PUT', 'name' => 'Fail save', 'icon_mode' => 'upload',
            'icon' => UploadedFile::fake()->create('icon.png', 5, 'image/png'),
        ], ['Accept' => 'application/json'])->assertServerError();

        $this->assertSame('original', $goal->fresh()->icon_public_id);
        $this->assertSame('Existing', $goal->fresh()->name);
    }
}
