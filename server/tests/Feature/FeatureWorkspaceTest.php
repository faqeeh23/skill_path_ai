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
