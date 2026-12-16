<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Quiz;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssessmentIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_without_an_enrollment_can_open_assessments(): void
    {
        $student = User::factory()->create();

        $this->actingAs($student)->getJson('/api/student/assessments')
            ->assertOk()
            ->assertJsonPath('journey.step', 'select_path')
            ->assertJsonPath('quizzes', [])
            ->assertJsonPath('attempts', []);

        $this->assertFalse($student->enrollments()->exists());
    }

    public function test_scoring_is_weighted_private_and_cannot_be_replayed(): void
    {
        $student = User::factory()->create();
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $goal = CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $path->skills()->attach($skill->id, ['target_mastery' => 0.8, 'importance_score' => 1]);
        $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $quiz = Quiz::create(['path_id' => $path->id, 'title' => 'HTML placement', 'status' => 'published', 'source' => 'manual']);
        $answers = [];
        foreach ([1, 3] as $position => $points) {
            $question = $quiz->questions()->create(['skill_id' => $skill->id, 'text' => 'Question '.$position, 'points' => $points, 'position' => $position]);
            $correct = $question->options()->create(['text' => 'Correct', 'is_correct' => true, 'position' => 0]);
            $wrong = $question->options()->create(['text' => 'Wrong', 'is_correct' => false, 'position' => 1]);
            $answers[$question->id] = $position === 0 ? $wrong->id : $correct->id;
        }
        $attempt = $this->actingAs($student)->postJson("/api/student/assessments/{$quiz->id}/attempts")->assertCreated();
        $this->assertArrayNotHasKey('is_correct', $attempt->json('questions.0.options.0'));
        $id = $attempt->json('id');
        $this->postJson("/api/student/assessment-attempts/{$id}/submit", ['answers' => $answers, 'score' => 100])->assertOk()->assertJsonPath('score', 0.75);
        $this->assertDatabaseHas('user_skills', ['user_id' => $student->id, 'skill_id' => $skill->id, 'mastery_score' => 0.75]);
        $this->postJson("/api/student/assessment-attempts/{$id}/submit", ['answers' => $answers])->assertConflict();
        $this->actingAs(User::factory()->create())->postJson("/api/student/assessment-attempts/{$id}/submit", ['answers' => $answers])->assertNotFound();
    }
}
