<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Path;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_requires_a_student_session(): void
    {
        $this->getJson('/api/student/dashboard')->assertUnauthorized();

        $instructor = User::factory()->create(['role' => 'instructor']);
        $this->actingAs($instructor)->getJson('/api/student/dashboard')->assertForbidden();
    }

    public function test_an_admin_approved_lesson_reaches_students_already_enrolled_and_placed(): void
    {
        config(['billing.enabled' => false]);
        $instructor = User::factory()->create(['role' => 'instructor']);
        $dashboardStudent = User::factory()->create();
        $roadmapStudent = User::factory()->create();
        $unplacedStudent = User::factory()->create();
        $goal = CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'Web foundations', 'slug' => 'web-foundations']);
        $skill = Skill::create(['name' => 'Semantic HTML', 'slug' => 'semantic-html']);
        $path->skills()->attach($skill->id, ['importance_score' => 0.8, 'target_mastery' => 0.75, 'is_required' => true]);

        foreach ([$dashboardStudent, $roadmapStudent] as $student) {
            $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
            $student->skills()->attach($skill->id, ['mastery_score' => 0.3]);
        }
        $unplacedStudent->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);

        $lesson = Lesson::create([
            'skill_id' => $skill->id,
            'instructor_id' => $instructor->id,
            'title' => 'Build a semantic page',
            'difficulty_level' => 'beginner',
            'video_url' => 'https://example.com/semantic-html.mp4',
            'transcript' => 'Use semantic landmarks to describe the page structure.',
            'processing_status' => 'ready',
            'status' => 'draft',
        ]);
        $archived = Lesson::create([
            'skill_id' => $skill->id,
            'instructor_id' => $instructor->id,
            'title' => 'Previous HTML lesson',
            'processing_status' => 'ready',
            'status' => 'archived',
        ]);
        $enrollment = $dashboardStudent->enrollments()->firstOrFail();
        $enrollment->pathItems()->create([
            'lesson_id' => $archived->id, 'sequence' => 1, 'last_position_seconds' => 30,
        ]);

        $lessonEndpoint = "/api/student/lessons/{$lesson->id}";
        $this->actingAs($dashboardStudent)->getJson($lessonEndpoint)->assertNotFound();
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('next_lesson', null);

        $this->actingAs($instructor)->putJson("/api/instructor/lessons/{$lesson->id}", [
            'title' => $lesson->title, 'skill_id' => $skill->id, 'status' => 'published',
        ])->assertForbidden();
        $this->assertSame('draft', $lesson->refresh()->status);
        $this->patchJson("/api/admin/lessons/{$lesson->id}/publish")->assertForbidden();
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->patchJson("/api/admin/lessons/{$lesson->id}/publish")
            ->assertOk()->assertJsonPath('status', 'published');

        $this->actingAs($dashboardStudent)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('next_lesson.id', $lesson->id)
            ->assertJsonPath('journey.href', "/dashboard/lessons/{$lesson->id}");
        $this->getJson($lessonEndpoint)->assertOk()
            ->assertJsonPath('access.allowed', true)
            ->assertJsonPath('playback_url', $lesson->video_url);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('lessons.total', 1);
        $this->assertSame(2, $enrollment->pathItems()->count());
        $this->assertSame(30, $enrollment->pathItems()->where('lesson_id', $archived->id)->firstOrFail()->last_position_seconds);

        $this->actingAs($roadmapStudent)->getJson('/api/student/paths')->assertOk()
            ->assertJsonPath('enrollments.0.lessons_count', 1)
            ->assertJsonPath('roadmap.0.lessons.0.id', $lesson->id);
        $this->getJson($lessonEndpoint)->assertOk()->assertJsonPath('lesson.id', $lesson->id);

        $this->actingAs($unplacedStudent)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('next_lesson', null);
        $this->getJson($lessonEndpoint)->assertNotFound();
    }

    public function test_instructor_edits_require_fresh_review_and_drafts_stay_private_after_completion(): void
    {
        config(['ai.token' => null]);
        $teacher = User::factory()->create(['role' => 'instructor']);
        $admin = User::factory()->create(['role' => 'admin']);
        $student = User::factory()->create();
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $path = CareerGoal::create(['name' => 'Web', 'slug' => 'web'])->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $path->skills()->attach($skill->id, ['is_required' => true, 'importance_score' => 1, 'target_mastery' => 0.8]);
        $enrollment = $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $payload = ['title' => 'Landmarks', 'skill_id' => $skill->id, 'instructor_id' => $admin->id,
            'video_url' => 'https://res.cloudinary.com/test/video/upload/demo.mp4', 'transcript' => 'Landmark tags'];
        $this->actingAs($teacher)->postJson('/api/instructor/lessons', $payload + ['status' => 'published'])->assertForbidden();
        $this->assertDatabaseCount('lessons', 0);
        $id = $this->postJson('/api/instructor/lessons', $payload + ['status' => 'draft'])
            ->assertCreated()->assertJsonPath('instructor_id', $teacher->id)->json('id');
        $submit = function () use ($teacher, $admin, $id) {
            $version = $this->actingAs($teacher)->getJson("/api/instructor/lessons/{$id}")->assertOk()->json('review_version');
            $pending = $this->postJson("/api/instructor/lessons/{$id}/submit", ['review_version' => $version])->assertOk();
            $this->actingAs($admin)->patchJson("/api/admin/lessons/{$id}/publish", ['review_version' => $pending->json('review_version')])->assertOk();
        };
        $submit();
        $enrollment->pathItems()->create(['lesson_id' => $id, 'sequence' => 1, 'completed_at' => now()]);
        $this->actingAs($teacher)->putJson("/api/instructor/lessons/{$id}", [
            'title' => 'Unreviewed revision', 'skill_id' => $skill->id, 'status' => 'draft',
        ])->assertOk()->assertJsonPath('status', 'draft');
        $this->actingAs($student)->getJson("/api/student/lessons/{$id}")->assertNotFound();
        $this->getJson('/api/student/paths')->assertOk()->assertDontSee('Unreviewed revision');
        $this->getJson('/api/student/dashboard')->assertJsonPath('lessons.completed', 1);
        $this->actingAs($admin)->patchJson("/api/admin/lessons/{$id}/publish")->assertConflict();
        $submit();
        $this->actingAs($student)->getJson("/api/student/lessons/{$id}")->assertOk()
            ->assertJsonPath('lesson.title', 'Unreviewed revision');
    }

    public function test_catalog_selection_activates_a_single_enrollment_and_keeps_the_skill_hierarchy(): void
    {
        $goal = CareerGoal::create(['name' => 'Full-Stack Developer', 'slug' => 'full-stack-developer']);
        $path = $goal->paths()->create(['title' => 'Full-Stack with React', 'slug' => 'full-stack-with-react']);
        $other = $goal->paths()->create(['title' => 'Full-Stack with Vue', 'slug' => 'full-stack-with-vue']);
        $draft = $goal->paths()->create(['title' => 'Empty curriculum', 'slug' => 'empty-curriculum']);
        $parent = Skill::create(['name' => 'React', 'slug' => 'react']);
        $child = Skill::create(['name' => 'React Components', 'slug' => 'react-components', 'parent_id' => $parent->id]);
        $vue = Skill::create(['name' => 'Vue', 'slug' => 'vue']);
        $path->skills()->attach($child->id, ['importance_score' => 0.8, 'target_mastery' => 0.75]);
        $other->skills()->attach($vue->id, ['importance_score' => 0.8, 'target_mastery' => 0.75]);

        $this->getJson("/api/catalog/paths?career_goal_id={$goal->id}")->assertOk()->assertJsonPath('total', 2);
        $this->getJson("/api/catalog/paths/{$draft->slug}")->assertNotFound();
        $this->getJson("/api/catalog/paths/{$path->slug}")->assertOk()
            ->assertJsonPath('career_goal.id', $goal->id)
            ->assertJsonCount(1, 'skills')
            ->assertJsonPath('skills.0.id', $child->id)
            ->assertJsonPath('skill_tree.0.id', $parent->id)
            ->assertJsonPath('skill_tree.1.parent_id', $parent->id);

        $this->putJson("/api/student/paths/{$path->slug}")->assertUnauthorized();
        $student = User::factory()->create();
        $this->actingAs($student)->getJson('/api/billing/subscription')
            ->assertOk()->assertJsonPath('requires_path_selection', true);
        $this->getJson("/api/catalog/paths/{$path->slug}")->assertOk();
        $this->assertFalse($student->enrollments()->exists());

        $this->putJson("/api/student/paths/{$path->slug}")->assertNoContent();
        $this->getJson('/api/billing/subscription')
            ->assertOk()->assertJsonPath('requires_path_selection', false);
        $enrollment = $student->enrollments()->where('path_id', $path->id)->firstOrFail();
        $lesson = Lesson::create([
            'skill_id' => $child->id,
            'instructor_id' => User::factory()->create(['role' => 'instructor'])->id,
            'title' => 'Introduction to components',
            'video_url' => 'https://example.test/components.mp4',
            'processing_status' => 'ready',
            'status' => 'published',
        ]);
        $enrollment->pathItems()->create(['lesson_id' => $lesson->id, 'sequence' => 1, 'completed_at' => now()]);

        $this->putJson("/api/student/paths/{$draft->slug}")->assertNotFound();
        $this->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('path.career_goal.id', $goal->id)
            ->assertJsonPath('path.skills.0.id', $parent->id);
        $this->getJson('/api/student/skills')->assertOk()
            ->assertJsonPath('skills.0.id', $child->id)
            ->assertJsonPath('skills.0.target_mastery', '0.7500')
            ->assertJsonPath('skills.0.mastery_score', null);

        $this->putJson("/api/student/paths/{$other->slug}")->assertConflict()
            ->assertJsonPath('reason', 'path_already_selected');
        $this->assertDatabaseHas('enrollments', ['id' => $enrollment->id, 'status' => 'active']);
        $this->assertDatabaseMissing('enrollments', ['user_id' => $student->id, 'path_id' => $other->id]);
        $this->putJson("/api/student/paths/{$path->slug}")->assertNoContent();
        $this->putJson("/api/student/paths/{$path->slug}")->assertNoContent();
        $this->getJson('/api/billing/subscription')
            ->assertOk()->assertJsonPath('requires_path_selection', false);
        $this->assertSame(1, $student->enrollments()->count());
        $this->assertSame(1, $student->enrollments()->where('status', 'active')->count());
        $this->getJson('/api/student/paths')->assertOk()
            ->assertJsonPath('lessons.0.lesson.id', $lesson->id)
            ->assertJsonPath('enrollments.0.completed_lessons_count', 1);

        // Historical enrollments remain readable but cannot replace the selected path.
        $history = $student->enrollments()->create(['path_id' => $other->id, 'status' => 'paused']);
        $this->putJson("/api/student/paths/{$other->slug}")->assertConflict();
        $this->assertSame('paused', $history->fresh()->status);
        $this->getJson('/api/student/paths?enrollment_id='.$history->id)->assertOk()
            ->assertJsonPath('focus_enrollment_id', $history->id);

        $path->update(['is_active' => false]);
        $this->putJson("/api/student/paths/{$path->slug}")->assertNotFound();
        $this->getJson('/api/student/paths')->assertOk()->assertJsonPath('lessons.0.lesson.id', $lesson->id);
        $this->actingAs(User::factory()->create())->getJson('/api/student/paths')
            ->assertJsonPath('enrollments', [])->assertJsonPath('lessons', [])->assertJsonPath('journey.step', 'select_path');
    }

    public function test_dashboard_reports_only_the_signed_in_students_published_learning_progress(): void
    {
        $student = User::factory()->create();
        $otherStudent = User::factory()->create();
        $instructor = User::factory()->create(['role' => 'instructor']);
        $goal = CareerGoal::create(['name' => 'Web Development', 'slug' => 'web']);
        $path = Path::create(['career_goal_id' => $goal->id, 'title' => 'Web Foundations', 'slug' => 'web-foundations']);
        $enrollment = $student->enrollments()->create(['path_id' => $path->id]);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);

        foreach (['Draft', 'Completed', 'Next'] as $index => $title) {
            $lesson = Lesson::create([
                'skill_id' => $skill->id,
                'instructor_id' => $instructor->id,
                'title' => $title,
                'video_url' => "https://example.test/$index.mp4",
                'processing_status' => 'ready',
                'status' => $title === 'Draft' ? 'draft' : 'published',
            ]);
            $enrollment->pathItems()->create([
                'lesson_id' => $lesson->id,
                'sequence' => $index + 1,
                'completed_at' => $title === 'Completed' ? now() : null,
                'last_position_seconds' => 30,
            ]);
        }

        $checkpoint = $path->quizzes()->create(['title' => 'HTML checkpoint', 'status' => 'published']);
        $path->quizzes()->create(['title' => 'Next checkpoint', 'status' => 'published']);
        $enrollment->quizSubmissions()->create(['quiz_id' => $checkpoint->id, 'submitted_at' => now()]);
        $enrollment->project()->create(['title' => 'Portfolio', 'description' => 'Build a portfolio.', 'status' => 'approved']);

        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('path.title', 'Web Foundations')
            ->assertJsonPath('lessons.total', 2)
            ->assertJsonPath('lessons.completed', 1)
            ->assertJsonPath('next_lesson.title', 'Next')
            ->assertJsonPath('next_lesson.resume_at', 30)
            ->assertJsonPath('checkpoint.submitted', 1)
            ->assertJsonPath('checkpoint.next', 'Next checkpoint')
            ->assertJsonPath('project.status', 'approved');

        Lesson::where('title', 'Completed')->update(['status' => 'archived']);
        $checkpoint->update(['status' => 'archived']);
        $this->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('lessons.completed', 1)
            ->assertJsonPath('lessons.total', 2)
            ->assertJsonPath('next_lesson.title', 'Next')
            ->assertJsonPath('checkpoint.submitted', 1)
            ->assertJsonPath('checkpoint.total', 2)
            ->assertJsonPath('checkpoint.next', 'Next checkpoint');

        $this->actingAs($otherStudent)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('path', null)->assertJsonPath('journey.step', 'select_path');
    }
}
