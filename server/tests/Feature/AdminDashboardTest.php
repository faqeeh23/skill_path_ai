<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Path;
use App\Models\PathItem;
use App\Models\Project;
use App\Models\QuizSubmission;
use App\Models\Skill;
use App\Models\TutorMessage;
use App\Models\User;
use App\Services\CloudinaryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminDashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->mock(CloudinaryService::class);
    }

    public function test_only_admins_can_create_instructors_with_unique_email_and_confirmed_password(): void
    {
        $payload = [
            'name' => 'Teaching account', 'email' => 'teacher@example.test',
            'password' => 'Example-Testing-42', 'password_confirmation' => 'Example-Testing-42',
            'role' => 'admin',
        ];
        $endpoint = '/api/admin/instructors';
        $this->postJson($endpoint, $payload)->assertUnauthorized();
        foreach (['student', 'instructor'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]))->postJson($endpoint, $payload)->assertForbidden();
        }
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->postJson($endpoint, array_replace($payload, ['password_confirmation' => 'wrong']))
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $created = $this->postJson($endpoint, $payload)->assertCreated()
            ->assertJsonPath('role', 'instructor')->assertJsonPath('email', $payload['email'])
            ->assertJsonMissingPath('password')->assertJsonMissingPath('password_hash');
        $account = User::findOrFail($created->json('id'));
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check($payload['password'], $account->getAuthPassword()));
        $this->postJson($endpoint, $payload)->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->getJson('/api/admin/users?role=instructor&search=teacher@example.test')->assertOk()
            ->assertJsonPath('data.0.id', $account->id);
    }

    public function test_admin_endpoints_require_an_active_verified_administrator(): void
    {
        $routes = ['users', 'career-goals', 'icons', 'skills', 'paths', 'lessons', 'quizzes', 'enrollments', 'projects', 'statistics'];
        foreach ($routes as $resource) {
            $this->getJson("/api/admin/$resource")->assertUnauthorized();
        }
        foreach (['student', 'instructor'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]));
            foreach ($routes as $resource) {
                $this->getJson("/api/admin/$resource")->assertForbidden();
            }
        }
        $this->actingAs(User::factory()->unverified()->create(['role' => 'admin']));
        $this->getJson('/api/admin/statistics')->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'admin', 'is_active' => false]));
        $this->getJson('/api/admin/statistics')->assertForbidden();
        $this->getJson('/api/user')->assertForbidden();
        $this->postJson('/api/email/verification-code', ['code' => '123456'])->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'student', 'is_active' => false]));
        $this->getJson('/api/student/dashboard')->assertForbidden();
        $this->getJson('/api/student/skills')->assertForbidden();
    }

    public function test_career_goal_deletion_checks_learning_path_relationships(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $goal = CareerGoal::create(['name' => 'Web developer', 'slug' => 'web-developer']);
        $path = Path::create(['career_goal_id' => $goal->id, 'title' => 'Frontend', 'slug' => 'frontend']);
        $this->getJson("/api/admin/career-goals/$goal->id")->assertOk()->assertJsonPath('paths.0.id', $path->id);
        $this->deleteJson("/api/admin/career-goals/$goal->id")->assertConflict();
        $unused = CareerGoal::create(['name' => 'IT support', 'slug' => 'it-support']);
        $this->deleteJson("/api/admin/career-goals/$unused->id")->assertOk();
        $this->assertDatabaseMissing('career_goals', ['id' => $unused->id]);
        $this->postJson('/api/admin/career-goals', ['name' => 'Long description', 'description' => str_repeat('a', 70000), 'icon_mode' => 'keep'])
            ->assertUnprocessable()->assertJsonValidationErrors('description');
    }

    public function test_icon_catalog_can_be_revalidated_only_with_admin_access(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $catalog = $this->getJson('/api/admin/icons')->assertOk();
        $etag = $catalog->headers->get('ETag');
        $this->assertNotEmpty($etag);
        $this->getJson('/api/admin/icons', ['If-None-Match' => $etag])->assertStatus(304);

        $this->actingAs(User::factory()->create(['role' => 'student']));
        $this->getJson('/api/admin/icons', ['If-None-Match' => $etag])->assertForbidden();
    }

    public function test_skills_and_paths_preserve_hierarchy_and_pivot_values(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $skills = '/api/admin/skills';
        $root = $this->postJson($skills, ['name' => 'React', 'icon_mode' => 'library', 'icon_key' => 'react/react-original.svg'])
            ->assertCreated()->assertJsonMissingPath('icon_public_id')->json('id');
        $child = $this->postJson($skills, ['name' => 'Hooks', 'parent_id' => $root, 'icon_mode' => 'keep'])
            ->assertCreated()->assertJsonPath('parent.id', $root)->json('id');
        $this->patchJson("$skills/$child", ['name' => 'React Hooks', 'icon_mode' => 'keep'])
            ->assertOk()->assertJsonPath('parent.id', $root);
        $this->patchJson("$skills/$child", ['name' => 'Hooks', 'parent_id' => null, 'icon_mode' => 'keep'])
            ->assertOk()->assertJsonPath('parent', null);
        $this->patchJson("$skills/$child", ['name' => 'Hooks', 'parent_id' => $root, 'icon_mode' => 'keep'])
            ->assertOk()->assertJsonPath('parent.id', $root);
        $this->getJson("$skills?level=child&search=Hooks")->assertOk()->assertJsonPath('total', 1);
        $this->putJson("$skills/$root", ['name' => 'React', 'parent_id' => $child, 'icon_mode' => 'keep'])
            ->assertUnprocessable()->assertJsonValidationErrors('parent_id');
        $this->postJson($skills, ['name' => 'react', 'icon_mode' => 'keep'])
            ->assertUnprocessable()->assertJsonValidationErrors('slug');
        $this->postJson($skills, ['name' => 'Effects', 'parent_id' => $child + 99, 'icon_mode' => 'keep'])
            ->assertUnprocessable()->assertJsonValidationErrors('parent_id');
        $this->deleteJson("$skills/$root")->assertConflict();

        $goal = CareerGoal::create(['name' => 'Web', 'slug' => 'web']);
        $payload = ['title' => 'React essentials', 'career_goal_id' => $goal->id, 'is_active' => true,
            'skills' => [['id' => $child, 'importance_score' => 0.7, 'target_mastery' => 0.8]]];
        $path = $this->postJson('/api/admin/paths', $payload)->assertCreated()
            ->assertJsonPath('skills.0.id', $child)->json('id');
        $this->assertDatabaseHas('path_skills', ['path_id' => $path, 'skill_id' => $child, 'importance_score' => 0.7, 'target_mastery' => 0.8]);
        $this->postJson('/api/admin/paths', $payload)->assertUnprocessable()->assertJsonValidationErrors('slug');
        $this->putJson("/api/admin/paths/$path", array_replace($payload, ['skills' => [['id' => $child, 'importance_score' => 1.1, 'target_mastery' => 0.8]]]))
            ->assertUnprocessable()->assertJsonValidationErrors('skills.0.importance_score');
        $this->deleteJson("$skills/$child")->assertConflict();
        $this->deleteJson("$skills/$root")->assertConflict();
        $this->putJson("/api/admin/paths/$path", array_replace($payload, ['title' => 'React fundamentals']))
            ->assertOk()->assertJsonPath('slug', 'react-essentials');
        $this->getJson('/api/catalog/paths/react-essentials')->assertOk()->assertJsonPath('title', 'React fundamentals');
        $this->putJson("/api/admin/paths/$path", array_replace($payload, ['title' => 'React fundamentals', 'is_active' => false, 'skills' => []]))
            ->assertOk()->assertJsonPath('is_active', false)->assertJsonCount(0, 'skills');
        $this->deleteJson("$skills/$child")->assertNoContent();
        $this->deleteJson("$skills/$root")->assertNoContent();
    }

    public function test_curriculum_can_filter_paths_by_shared_skill_and_career_goal(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $skill = Skill::create(['name' => 'HTML forms', 'slug' => 'html-forms']);
        $frontend = CareerGoal::create(['name' => 'Frontend developer', 'slug' => 'frontend-developer']);
        $fullStack = CareerGoal::create(['name' => 'Full-stack developer', 'slug' => 'full-stack-developer']);
        $frontendPath = $frontend->paths()->create(['title' => 'Frontend basics', 'slug' => 'frontend-basics']);
        $fullStackPath = $fullStack->paths()->create(['title' => 'Full-stack basics', 'slug' => 'full-stack-basics']);
        $unrelated = $frontend->paths()->create(['title' => 'Frontend testing', 'slug' => 'frontend-testing']);

        foreach ([$frontendPath, $fullStackPath] as $path) {
            $path->skills()->attach($skill, ['importance_score' => .8, 'target_mastery' => .8]);
        }

        $response = $this->getJson("/api/admin/paths?skill_id={$skill->id}")->assertOk()->assertJsonPath('total', 2);
        $this->assertNotContains($unrelated->id, array_column($response->json('data'), 'id'));
        $this->getJson("/api/admin/paths?skill_id={$skill->id}&career_goal_id={$frontend->id}")->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $frontendPath->id);
        $this->getJson('/api/admin/paths?skill_id=0')->assertUnprocessable()->assertJsonValidationErrors('skill_id');
    }

    public function test_admin_can_attach_an_authenticated_upload_and_enrolled_students_receive_a_playback_url(): void
    {
        config(['services.cloudinary.url' => 'cloudinary://123:test-secret@skillpath-test']);
        $cloudinary = \Mockery::mock(CloudinaryService::class, [])->makePartial();
        $this->app->instance(CloudinaryService::class, $cloudinary);
        $student = User::factory()->create(['role' => 'student']);
        $instructor = User::factory()->create(['role' => 'instructor']);
        $admin = User::factory()->create(['role' => 'admin']);
        $skill = Skill::create(['name' => 'Video lesson skill', 'slug' => 'video-lesson-skill']);
        $signatureUrl = '/api/media/videos/signature';

        $this->postJson($signatureUrl)->assertUnauthorized();
        $this->actingAs($student)->postJson($signatureUrl)->assertForbidden();
        $upload = $this->actingAs($admin)->postJson($signatureUrl)->assertOk()
            ->assertJsonPath('type', 'authenticated')
            ->assertJsonPath('overwrite', 'false')
            ->assertJsonPath('allowed_formats', 'mp4,webm,mov')
            ->json();
        $this->assertSame(sha1(sprintf('allowed_formats=mp4,webm,mov&overwrite=false&public_id=%s&timestamp=%s&type=authenticatedtest-secret',
            $upload['public_id'], $upload['timestamp'])), $upload['signature']);

        $publicId = $upload['public_id'];
        $cloudinary->shouldReceive('getVideoDetails')->with($publicId)->twice()->andReturn([
            'public_id' => $publicId, 'duration' => 881.1, 'format' => 'mp4', 'bytes' => 24500000,
        ]);
        $payload = [
            'title' => 'Video lesson', 'skill_id' => $skill->id, 'instructor_id' => $instructor->id,
            'status' => 'draft', 'duration_seconds' => 15,
        ];
        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->postJson('/api/admin/lessons', $payload + ['video_public_id' => $publicId])
            ->assertUnprocessable()->assertJsonValidationErrors('video_public_id');
        $this->actingAs($admin)->postJson('/api/media/videos/verify', ['public_id' => $publicId])->assertOk()
            ->assertJsonPath('video.video_public_id', $publicId)->assertJsonPath('video.duration_seconds', 882);
        $legacyUrl = 'https://res.cloudinary.com/skillpath-test/video/authenticated/v123/'.$publicId.'.mp4';
        $this->postJson('/api/admin/lessons', $payload + ['video_url' => $legacyUrl])
            ->assertUnprocessable()->assertJsonValidationErrors('video_url');
        $lesson = $this->postJson('/api/admin/lessons', $payload + ['video_public_id' => $publicId])->assertCreated()
            ->assertJsonPath('video_public_id', $publicId)->assertJsonPath('duration_seconds', 882)
            ->assertJsonPath('video_url', null)->assertJsonPath('processing_status', 'transcribing')->json();
        $this->assertDatabaseHas('lessons', ['id' => $lesson['id'], 'video_public_id' => $publicId, 'duration_seconds' => 882]);
        $this->assertMatchesRegularExpression('~^https://res\.cloudinary\.com/skillpath-test/video/authenticated/s--[^/]+--/~',
            $lesson['video_playback_url']);
        $lessonUrl = '/api/admin/lessons/'.$lesson['id'];
        $playbackUrl = '/api/lessons/'.$lesson['id'].'/playback';
        $this->getJson($lessonUrl)->assertOk()
            ->assertJsonPath('video_playback_url', $lesson['video_playback_url']);
        $this->getJson($playbackUrl)->assertOk()->assertJsonPath('playback_url', $lesson['video_playback_url']);
        $this->putJson($lessonUrl, array_replace($payload, ['title' => 'Renamed lesson']))
            ->assertUnprocessable()->assertJsonValidationErrors('transcript');

        $replacement = $this->postJson($signatureUrl)->assertOk()->json('public_id');
        $cloudinary->shouldReceive('getVideoDetails')->with($replacement)->once()->andReturn([
            'public_id' => $replacement, 'duration' => 95, 'format' => 'webm', 'bytes' => 2500000,
        ]);
        $updated = $this->putJson($lessonUrl, array_replace($payload, [
            'status' => 'draft', 'transcript' => 'Caption text.', 'video_public_id' => $replacement,
        ]))->assertOk()->assertJsonPath('video_public_id', $replacement)->assertJsonPath('duration_seconds', 95)
            ->assertJsonPath('processing_status', 'transcribing')->json();
        // Publish only after the replacement has completed processing.
        Lesson::findOrFail($lesson['id'])->forceFill(['pending_content_version' => null, 'processing_status' => 'ready', 'status' => 'published', 'transcript' => 'Verified replacement transcript.'])->save();

        $goal = CareerGoal::create(['name' => 'Video goal', 'slug' => 'video-goal']);
        $path = $goal->paths()->create(['title' => 'Video path', 'slug' => 'video-path']);
        $enrollment = $student->enrollments()->create(['path_id' => $path->id]);
        $enrollment->pathItems()->create(['lesson_id' => $lesson['id'], 'sequence' => 1]);
        $this->actingAs(User::factory()->create(['role' => 'student']))->getJson($playbackUrl)->assertForbidden();
        $this->actingAs($student)->getJson($playbackUrl)->assertOk()->assertJsonPath('playback_url', $updated['video_playback_url']);
        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('next_lesson.video_url', $updated['video_playback_url'])->assertJsonMissingPath('next_lesson.video_public_id');
    }

    public function test_lessons_assessments_and_monitoring_use_real_related_records(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $student = User::factory()->create(['role' => 'student']);
        $instructor = User::factory()->create(['role' => 'instructor']);
        User::factory()->unverified()->create(['role' => 'student']);
        $this->actingAs($admin);
        $skill = $this->postJson('/api/admin/skills', ['name' => 'React', 'icon_mode' => 'keep'])->assertCreated()->json('id');
        $goal = CareerGoal::create(['name' => 'Web', 'slug' => 'web']);
        $path = Path::create(['career_goal_id' => $goal->id, 'title' => 'Frontend', 'slug' => 'frontend']);
        $path->skills()->attach($skill, ['importance_score' => 0.8, 'target_mastery' => 0.9]);

        $lessonPayload = ['title' => 'Effects', 'skill_id' => $skill, 'instructor_id' => $instructor->id, 'status' => 'published'];
        $this->postJson('/api/admin/lessons', $lessonPayload)->assertUnprocessable()->assertJsonValidationErrors('status');
        $this->postJson('/api/admin/lessons', $lessonPayload + ['video_url' => 'https://example.test/video'])
            ->assertUnprocessable()->assertJsonValidationErrors('video_url');
        $lesson = $this->postJson('/api/admin/lessons', $lessonPayload + [
            'video_url' => 'https://res.cloudinary.com/skillpath/video/upload/test.mp4', 'transcript' => 'Lesson transcript.',
        ])->assertCreated()->assertJsonPath('processing_status', 'ready')->json('id');

        $quizzes = '/api/admin/quizzes';
        $quizPayload = ['path_id' => $path->id, 'source_lesson_id' => $lesson, 'title' => 'Review effects', 'passing_score' => 70, 'status' => 'published'];
        $this->postJson($quizzes, $quizPayload + ['questions' => []])->assertUnprocessable()->assertJsonValidationErrors('questions');
        $question = ['skill_id' => $skill, 'text' => 'Which answer is correct?', 'points' => 4, 'options' => [
            ['text' => 'First option', 'is_correct' => true],
            ['text' => 'Second option', 'is_correct' => false],
        ]];
        $quiz = $this->postJson($quizzes, $quizPayload + ['questions' => [$question]])->assertCreated()->json();
        $quizUrl = "$quizzes/{$quiz['id']}";
        $this->putJson($quizUrl, $quizPayload + ['questions' => [$question]])->assertConflict();

        $enrollment = Enrollment::create(['user_id' => $student->id, 'path_id' => $path->id, 'status' => 'active']);
        PathItem::create(['enrollment_id' => $enrollment->id, 'lesson_id' => $lesson, 'sequence' => 1, 'completed_at' => now()]);
        $submission = QuizSubmission::create(['enrollment_id' => $enrollment->id, 'quiz_id' => $quiz['id'], 'submitted_at' => now()]);
        $submission->answers()->create(['question_id' => $quiz['questions'][0]['id'], 'option_id' => $quiz['questions'][0]['options'][0]['id']]);
        $project = Project::create(['enrollment_id' => $enrollment->id, 'title' => 'Portfolio', 'description' => 'Build a portfolio.']);
        $project->submissions()->create(['repo_url' => 'https://example.test/repo', 'logs' => 'Internal build logs.']);
        foreach (['user', 'assistant'] as $role) {
            TutorMessage::create(['user_id' => $student->id, 'lesson_id' => $lesson, 'role' => $role, 'content' => 'Private tutor message']);
        }

        $this->getJson("/api/admin/paths/$path->id")->assertOk()->assertJsonPath('completed_curricula_count', 1);
        $this->getJson("/api/admin/enrollments?user_id=$student->id&search=Frontend")->assertOk()
            ->assertJsonPath('data.0.completed_lessons_count', 1)->assertJsonPath('data.0.completed_assessments_count', 1);
        $this->getJson("/api/admin/enrollments/$enrollment->id")->assertOk()->assertJsonPath('project.id', $project->id);
        $this->getJson("$quizUrl/submissions")->assertOk()->assertJsonPath('data.0.score_percent', 100)->assertJsonMissingPath('data.0.answers');
        $this->putJson($quizUrl, ['status' => 'archived'])->assertOk()->assertJsonPath('completed_count', 1);
        $this->getJson("/api/admin/projects/$project->id")->assertOk()->assertJsonMissingPath('submissions.0.logs');
        $this->getJson('/api/admin/statistics')->assertOk()->assertJsonPath('tutor_learner_lesson_pairs', 1)
            ->assertJsonPath('tutor_messages_by_role.assistant', 1)->assertDontSee('Private tutor message');
        $this->getJson('/api/admin/users?role=student&verified=0')->assertOk()->assertJsonPath('total', 1);
    }

    public function test_public_catalog_and_student_skill_profile_share_icons_without_exposing_private_fields(): void
    {
        $goal = CareerGoal::create(['name' => 'Web', 'slug' => 'web']);
        $path = Path::create(['career_goal_id' => $goal->id, 'title' => 'Frontend', 'slug' => 'frontend', 'is_active' => true]);
        Path::create(['career_goal_id' => $goal->id, 'title' => 'Old frontend', 'slug' => 'old-frontend', 'is_active' => false]);
        $skill = Skill::create(['name' => 'React', 'slug' => 'react',
            'icon_url' => 'https://res.cloudinary.com/skillpath/image/upload/react.png', 'icon_public_id' => 'private-reference']);
        $path->skills()->attach($skill->id, ['importance_score' => 0.8, 'target_mastery' => 0.9]);

        $this->getJson('/api/catalog/paths?search=React')->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.skills.0.icon_url', $skill->icon_url)
            ->assertJsonMissingPath('data.0.skills.0.icon_public_id')->assertJsonMissingPath('data.0.skills.0.pivot');
        $this->getJson('/api/catalog/paths/old-frontend')->assertNotFound();
        $this->getJson('/api/student/skills')->assertUnauthorized();

        $student = User::factory()->create();
        Enrollment::create(['user_id' => $student->id, 'path_id' => $path->id]);
        $this->actingAs($student);
        $this->getJson('/api/student/skills')->assertOk()->assertJsonPath('skills.0.mastery_score', null)
            ->assertJsonPath('skills.0.icon_url', $skill->icon_url);
        $student->skills()->attach($skill->id, ['mastery_score' => 0, 'updated_at' => now()]);
        $this->getJson('/api/student/skills')->assertOk()->assertJsonPath('skills.0.mastery_score', '0.0000');
    }
}
