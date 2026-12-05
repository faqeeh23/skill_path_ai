<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Quiz;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssessmentDraftTest extends TestCase
{
    use RefreshDatabase;

    public function test_resume_draft_revision_privacy_deadline_and_persisted_result(): void
    {
        $student = User::factory()->create();
        $goal = CareerGoal::create(['name' => 'Web', 'slug' => 'web']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $path->skills()->attach($skill->id, ['is_required' => true]);
        $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $quiz = Quiz::create(['path_id' => $path->id, 'title' => 'Checkpoint', 'status' => 'published', 'source' => 'manual', 'time_limit_minutes' => 10]);
        $q = $quiz->questions()->create(['skill_id' => $skill->id, 'text' => 'Main content?', 'points' => 2, 'position' => 0]);
        $option = $q->options()->create(['text' => 'main', 'is_correct' => true, 'position' => 0]);
        $q->options()->create(['text' => 'span', 'is_correct' => false, 'position' => 1]);
        $start = "/api/student/assessments/{$quiz->id}/attempts";
        $id = $this->actingAs($student)->postJson($start)->assertCreated()->json('id');
        $this->getJson('/api/student/assessments')->assertOk()
            ->assertJsonPath('attempts.0.quiz_id', $quiz->id)
            ->assertJsonPath('attempts.0.resumable', true);
        $url = "/api/student/assessment-attempts/{$id}";
        $answers = [$q->id => $option->id];
        $this->putJson($url.'/draft', ['revision' => 0, 'answers' => [$q->id => 99999]])->assertUnprocessable();
        $this->putJson($url.'/draft', ['revision' => 0, 'answers' => $answers])->assertOk()->assertJsonPath('revision', 1);
        $this->putJson($url.'/draft', ['revision' => 0, 'answers' => []])->assertConflict();
        $this->getJson($url)->assertOk()->assertJsonPath('draft_answers.'.$q->id, $option->id)->assertJsonMissingPath('questions.0.options.0.is_correct');
        $this->postJson($start)->assertCreated()->assertJsonPath('id', $id);
        $this->postJson($url.'/submit', ['answers' => $answers])->assertOk()->assertJsonPath('score', 1);
        $this->getJson('/api/student/assessments')->assertOk()->assertJsonPath('attempts.0.resumable', false);
        $this->getJson($url)->assertOk()->assertJsonPath('result.score', 1);
        $this->putJson($url.'/draft', ['revision' => 1, 'answers' => $answers])->assertConflict();
        $this->actingAs(User::factory()->create())->getJson($url)->assertNotFound();
        $this->actingAs($student)->postJson($start)->assertConflict()
            ->assertJsonPath('message', 'Every required skill in this placement already has evidence. Placement is not needed.');
    }
}
