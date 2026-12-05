<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Quiz;
use App\Models\Skill;
use App\Models\User;
use App\Services\Assessment\QuizSubmissionService;
use App\Services\Learning\PersonalizedPathService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RemediationTest extends TestCase
{
    use RefreshDatabase;

    public function test_plan_ranks_eligible_gaps_and_two_wrong_checkpoint_answers_choose_an_alternative(): void
    {
        $student = User::factory()->create();
        $instructor = User::factory()->create(['role' => 'instructor']);
        $goal = CareerGoal::create(['name' => 'Web', 'slug' => 'web']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $first = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $second = Skill::create(['name' => 'React', 'slug' => 'react']);
        $path->skills()->attach([$first->id => ['is_required' => true, 'sequence' => 1, 'importance_score' => 0.1, 'target_mastery' => 0.8], $second->id => ['is_required' => true, 'sequence' => 2, 'importance_score' => 1, 'target_mastery' => 0.8]]);
        $make = fn ($skill, $title) => Lesson::create(['title' => $title, 'skill_id' => $skill->id, 'instructor_id' => $instructor->id, 'status' => 'published', 'processing_status' => 'ready']);
        $base = $make($first, 'HTML basics');
        $make($second, 'Components');
        $enrollment = $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $student->skills()->attach([$first->id => ['mastery_score' => 0.2], $second->id => ['mastery_score' => 0.2]]);
        app(PersonalizedPathService::class)->generate($enrollment);
        $this->assertSame('Components', $enrollment->pathItems()->first()->lesson->title);
        $enrollment->pathItems()->where('lesson_id', $base->id)->update(['completed_at' => now()]);
        $alternative = $make($first, 'Another explanation');
        $quiz = Quiz::create(['skill_id' => $first->id, 'title' => 'Checkpoint', 'status' => 'published', 'source' => 'manual']);
        $q = $quiz->questions()->create(['skill_id' => $first->id, 'text' => 'Which tag?', 'points' => 1, 'position' => 0]);
        $q->options()->create(['text' => 'main', 'is_correct' => true, 'position' => 0]);
        $wrong = $q->options()->create(['text' => 'span', 'is_correct' => false, 'position' => 1]);
        $q2 = $quiz->questions()->create(['skill_id' => $first->id, 'text' => 'Second tag?', 'points' => 1, 'position' => 1]);
        $q2->options()->create(['text' => 'main', 'is_correct' => true, 'position' => 0]);
        $wrong2 = $q2->options()->create(['text' => 'span', 'is_correct' => false, 'position' => 1]);
        $service = app(QuizSubmissionService::class);
        $attempt = $service->start($enrollment, $quiz);
        $service->submit($attempt, [$q->id => $wrong->id, $q2->id => $wrong2->id]);
        $this->assertDatabaseHas('path_items', ['enrollment_id' => $enrollment->id, 'lesson_id' => $alternative->id, 'source' => 'remedial', 'trigger_submission_id' => $attempt->id]);
        $this->assertNotNull($enrollment->pathItems()->where('lesson_id', $base->id)->first()->completed_at);
        $next = $service->start($enrollment, $quiz);
        $service->submit($next, [$q->id => $wrong->id, $q2->id => $wrong2->id]);
        $this->assertNull($enrollment->pathItems()->where('lesson_id', $base->id)->first()->completed_at);
        $this->assertSame(3, $enrollment->pathItems()->count());
    }
}
