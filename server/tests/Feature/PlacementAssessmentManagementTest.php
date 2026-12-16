<?php

namespace Tests\Feature;

use App\Jobs\GenerateQuizJob;
use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Quiz;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class PlacementAssessmentManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_controls_the_selected_skills_and_total_questions(): void
    {
        config(['ai.token' => 'test-token']);
        Queue::fake();
        Http::preventStrayRequests();
        $admin = User::factory()->create(['role' => 'admin']);
        $goal = CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'Web foundations', 'slug' => 'web-foundations']);
        $skills = collect(['Git', 'HTML', 'CSS', 'JavaScript', 'PHP'])->map(function ($name, $index) use ($path) {
            $skill = Skill::create(['name' => $name, 'slug' => strtolower($name)]);
            $path->skills()->attach($skill->id, ['is_required' => true, 'sequence' => $index + 1]);

            return $skill;
        });
        $selected = $skills->take(4)->pluck('id')->all();
        $outside = Skill::create(['name' => 'SQL', 'slug' => 'sql']);
        $endpoint = "/api/admin/placement-assessments/paths/{$path->id}/generate";

        $this->actingAs($admin)->postJson($endpoint, ['question_count' => 3, 'skill_ids' => $selected])
            ->assertUnprocessable()->assertJsonValidationErrors('question_count');
        $this->postJson($endpoint, ['question_count' => 11, 'skill_ids' => [$outside->id]])
            ->assertUnprocessable()->assertJsonValidationErrors('skill_ids');
        $this->postJson($endpoint, ['question_count' => 41, 'skill_ids' => $selected])
            ->assertUnprocessable()->assertJsonValidationErrors('question_count');

        $this->travel(1)->minutes();
        $requestId = $this->postJson($endpoint, ['question_count' => 11, 'skill_ids' => $selected])
            ->assertAccepted()->json('id');
        $this->travelBack();
        $job = Queue::pushed(GenerateQuizJob::class)->sole();
        $this->assertSame($selected, $job->placementSkillIds);
        $this->assertSame(11, $job->placementQuestionCount);
        $this->assertSame($requestId, $job->generationKey);

        $questions = array_map(fn ($index) => [
            'skill_id' => $selected[$index % 4], 'text' => 'Placement question '.($index + 1), 'points' => 1,
            'explanation' => 'Explanation.',
            'options' => [
                ['text' => 'Correct', 'is_correct' => true], ['text' => 'Other', 'is_correct' => false], ['text' => 'Distractor', 'is_correct' => false],
            ],
        ], range(0, 10));
        Http::fake(['*/quizzes/generate-placement' => Http::response(['title' => 'Web placement', 'questions' => $questions])]);
        $job->handle();
        Http::assertSent(fn ($request) => $request['question_count'] === 11 && array_column($request['skills'], 'skill_id') === $selected);
        $quiz = Quiz::sole();
        $this->assertSame('draft', $quiz->status);
        $this->assertSame([3, 3, 3, 2], $quiz->questions()->orderBy('position')->pluck('skill_id')->countBy()->values()->all());
    }

    public function test_admin_can_generate_review_and_publish_curriculum_scoped_placement(): void
    {
        config(['ai.token' => 'test-token']);
        Queue::fake();
        Http::preventStrayRequests();
        $admin = User::factory()->create(['role' => 'admin']);
        $student = User::factory()->create();
        $goal = CareerGoal::create(['name' => 'Web development', 'slug' => 'web-development']);
        $path = $goal->paths()->create(['title' => 'Web foundations', 'slug' => 'web-foundations', 'is_active' => true]);
        $json = Skill::create(['name' => 'JSON', 'slug' => 'json']);
        $forms = Skill::create(['name' => 'Forms', 'slug' => 'forms']);
        $optional = Skill::create(['name' => 'Animations', 'slug' => 'animations']);
        $path->skills()->attach([
            $json->id => ['is_required' => true, 'sequence' => 1],
            $forms->id => ['is_required' => true, 'sequence' => 2],
            $optional->id => ['is_required' => false, 'sequence' => 3],
        ]);
        Lesson::create([
            'title' => 'JSON responses', 'skill_id' => $json->id, 'instructor_id' => $admin->id,
            'status' => 'published', 'processing_status' => 'ready', 'transcript' => str_repeat('JSON represents structured data. ', 3),
        ]);
        $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $endpoint = "/api/admin/placement-assessments/paths/{$path->id}";
        $question = fn (Skill $skill, string $text) => [
            'skill_id' => $skill->id, 'text' => $text, 'points' => 1, 'explanation' => 'Explanation.',
            'options' => [
                ['text' => 'Correct', 'is_correct' => true], ['text' => 'Distractor', 'is_correct' => false], ['text' => 'Other', 'is_correct' => false],
            ],
        ];
        $questions = [
            $question($json, 'Which option represents JSON?'), $question($json, 'Which payload represents a list?'),
            $question($forms, 'Which option labels a form control?'), $question($forms, 'How should a form convey an error?'),
        ];
        $this->actingAs($student)->postJson($endpoint.'/generate')->assertForbidden();
        $this->actingAs($admin)->getJson($endpoint)->assertOk()->assertJsonCount(2, 'skills')->assertJsonPath('published_skill_count', 0);
        $requestId = $this->postJson($endpoint.'/generate')->assertAccepted()->assertJsonPath('status', 'queued')->json('id');
        $this->postJson($endpoint.'/generate')->assertAccepted()->assertJsonPath('id', $requestId);
        Queue::assertPushed(GenerateQuizJob::class, 1);
        Http::fake(['*/quizzes/generate-placement' => Http::response(['title' => 'Web placement', 'questions' => $questions])]);
        $job = new GenerateQuizJob(null, $admin->id, $requestId, $path->id);
        $job->handle();
        $job->handle();
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => array_column($request['skills'], 'skill_id') === [$json->id, $forms->id]
            && str_contains($request['skills'][0]['lesson_context'], 'structured data')
            && $request['skills'][1]['lesson_context'] === '');

        $draft = Quiz::sole();
        $this->getJson($endpoint)->assertOk()->assertJsonPath('generation.quiz_id', $draft->id)
            ->assertJsonPath('has_generated_draft', true)->assertJsonPath('published_skill_count', 0);
        $this->actingAs($student)->getJson('/api/student/journey')->assertJsonPath('journey.step', 'missing_placement');

        $payload = ['title' => $draft->title, 'path_id' => $path->id, 'status' => 'published', 'passing_score' => 70, 'questions' => $questions];
        $this->actingAs($admin)->postJson('/api/admin/quizzes', [
            ...$payload, 'questions' => [$question($optional, 'Which option animates?')],
        ])->assertUnprocessable()->assertJsonValidationErrors('questions.0.skill_id');
        $this->postJson('/api/admin/quizzes', [...$payload, 'status' => 'draft'])->assertCreated()->assertJsonPath('source', 'manual');
        $this->putJson("/api/admin/quizzes/{$draft->id}", $payload)->assertOk()->assertJsonPath('reviewed_by', $admin->id);
        $this->getJson($endpoint)->assertOk()->assertJsonPath('published_skill_count', 2)->assertJsonPath('has_generated_draft', false);
        $this->actingAs($student)->getJson('/api/student/journey')->assertJsonPath('journey.quiz_id', $draft->id);
        $attempt = $this->postJson("/api/student/assessments/{$draft->id}/attempts")->assertCreated()->json('id');
        $answers = $draft->questions()->with('options')->get()->mapWithKeys(fn ($item) =>
            [$item->id => $item->options->firstWhere('is_correct', $item->skill_id === $forms->id)->id]);
        $this->postJson("/api/student/assessment-attempts/{$attempt}/submit", ['answers' => $answers])->assertOk();
        $this->assertDatabaseHas('user_skills', ['user_id' => $student->id, 'skill_id' => $json->id, 'mastery_score' => 0]);
        $this->assertDatabaseHas('user_skills', ['user_id' => $student->id, 'skill_id' => $forms->id, 'mastery_score' => 1]);
    }
}
