<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FeatureWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_instructor_cannot_read_or_edit_another_instructors_lesson(): void
    {
        $owner = User::factory()->create(['role' => 'instructor']);
        $other = User::factory()->create(['role' => 'instructor']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create(['title' => 'Private draft', 'skill_id' => $skill->id, 'instructor_id' => $owner->id, 'status' => 'draft']);
        $this->actingAs($other)->getJson('/api/instructor/lessons')->assertOk()->assertJsonPath('total', 0);
        $this->getJson('/api/instructor/lessons/'.$lesson->id)->assertNotFound();
        $this->putJson('/api/instructor/lessons/'.$lesson->id, ['title' => 'Changed'])->assertNotFound();
        $this->actingAs(User::factory()->create())->getJson('/api/instructor/overview')->assertForbidden();
    }

    public function test_admin_review_detects_concurrent_draft_changes_on_both_publish_routes(): void
    {
        $teacher = User::factory()->create(['role' => 'instructor']);
        $admin = User::factory()->create(['role' => 'admin']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create(['title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => $teacher->id,
            'status' => 'draft', 'processing_status' => 'ready', 'video_url' => 'https://example.test/lesson.mp4', 'transcript' => 'Original']);
        $url = '/api/admin/lessons/'.$lesson->id;
        $version = $this->actingAs($admin)->getJson($url)->assertOk()->json('review_version');
        $this->assertNotEmpty($version);
        $lesson->update(['transcript' => 'Revised during review']);
        $this->patchJson($url.'/publish', ['review_version' => $version])->assertConflict();
        $this->putJson($url, ['title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => $teacher->id,
            'status' => 'published', 'review_version' => $version])->assertConflict();
        $this->assertSame('draft', $lesson->refresh()->status);
        $current = $this->getJson($url)->json('review_version');
        $this->patchJson($url.'/publish', ['review_version' => $current])->assertOk()->assertJsonPath('status', 'published');
    }

    public function test_shared_quiz_editor_preserves_instructor_ownership(): void
    {
        $owner = User::factory()->create(['role' => 'instructor']);
        $other = User::factory()->create(['role' => 'instructor']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $id = $this->actingAs($owner)->postJson('/api/instructor/quizzes', [
            'title' => 'Private draft', 'skill_id' => $skill->id, 'passing_score' => 70, 'questions' => [], 'status' => 'draft',
        ])->assertCreated()->assertJsonPath('created_by', $owner->id)->json('id');
        $this->actingAs($other)->putJson("/api/instructor/quizzes/{$id}", ['status' => 'archived'])->assertNotFound();
        $this->actingAs($owner)->putJson("/api/instructor/quizzes/{$id}", ['status' => 'archived'])
            ->assertOk()->assertJsonPath('status', 'archived');
    }

    public function test_project_idea_uses_the_signed_in_students_enrollment(): void
    {
        $student = User::factory()->create();
        $goal = CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $enrollment = $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $this->actingAs($student)->postJson('/api/student/project-proposals', ['title' => 'Accessible planner', 'description' => 'I will build an accessible planner with clear semantic HTML and forms.', 'enrollment_id' => 999])->assertConflict();
        $this->postJson('/api/student/project-proposals', ['title' => 'Accessible planner', 'description' => 'I will build an accessible planner with clear semantic HTML and forms.', 'enrollment_id' => $enrollment->id])->assertCreated();
        $this->assertDatabaseHas('projects', ['enrollment_id' => $enrollment->id, 'status' => 'proposed']);
        $this->actingAs(User::factory()->create())->getJson('/api/student/project-proposals')->assertExactJson([]);
    }

    public function test_instructor_lesson_filters_run_before_pagination_and_keep_owner_scope(): void
    {
        $instructor = User::factory()->create(['role' => 'instructor']);
        $other = User::factory()->create(['role' => 'instructor']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $attributes = ['instructor_id' => $instructor->id, 'skill_id' => $skill->id, 'status' => 'draft'];
        $ready = Lesson::create(['title' => 'HTML tables', 'processing_status' => 'ready', 'video_url' => 'https://example.com/video.mp4'] + $attributes);
        Lesson::create(['title' => 'HTML forms', 'processing_status' => 'ready', 'instructor_id' => $other->id] + $attributes);

        foreach (range(1, 21) as $number) {
            Lesson::create(['title' => 'Draft '.$number] + $attributes);
        }

        $this->actingAs($instructor)->getJson('/api/instructor/overview')
            ->assertOk()->assertJsonPath('lessons', 22)->assertJsonPath('ready_to_publish', 1);
        $this->getJson('/api/instructor/lessons?stage=ready&search=HTML&videos=1')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $ready->id);
    }
}
