<?php

namespace Tests\Feature;

use App\Jobs\GenerateQuizJob;
use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Quiz;
use App\Models\QuizGenerationRequest;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class QuizGenerationTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_catalog_exposes_leaf_skill_readiness_and_reuses_a_queued_request(): void
    {
        config(['ai.token' => 'secret']);
        Queue::fake();
        $admin = User::factory()->create(['role' => 'admin']);
        $instructor = User::factory()->create(['role' => 'instructor']);
        $group = Skill::create(['name' => 'Web APIs', 'slug' => 'web-apis']);
        $ready = Skill::create(['name' => 'JSON', 'slug' => 'json', 'parent_id' => $group->id]);
        $blocked = Skill::create(['name' => 'Requests', 'slug' => 'requests', 'parent_id' => $group->id]);
        foreach ([
            [$ready, 'published', str_repeat('JSON represents structured data. ', 3)],
            [$blocked, 'published', 'Too short'],
            [$blocked, 'draft', str_repeat('Draft material about HTTP requests. ', 3)],
        ] as [$skill, $status, $transcript]) {
            Lesson::create([
                'title' => $skill->name.' lesson', 'skill_id' => $skill->id, 'instructor_id' => $instructor->id,
                'status' => $status, 'processing_status' => 'ready', 'transcript' => $transcript,
            ]);
        }

        $catalogUrl = '/api/admin/quizzes/generation-skills';
        $this->actingAs($instructor)->getJson($catalogUrl)->assertForbidden();
        $this->actingAs($admin)->getJson($catalogUrl)->assertOk()
            ->assertJsonPath('ai_configured', true)
            ->assertJsonCount(2, 'skills')
            ->assertJsonPath('skills.0.group', 'Web APIs')
            ->assertJsonPath('skills.0.has_context', true)
            ->assertJsonMissingPath('skills.0.transcript')
            ->assertJsonPath('skills.1.ready_lessons_count', 1)
            ->assertJsonPath('skills.1.has_context', false);

        $this->postJson("/api/admin/skills/{$blocked->id}/quizzes/generate")->assertConflict();
        $generateUrl = "/api/admin/skills/{$ready->id}/quizzes/generate";
        $requestId = $this->postJson($generateUrl)->assertAccepted()->assertJsonPath('status', 'queued')->json('request_id');
        $this->postJson($generateUrl)->assertAccepted()->assertJsonPath('request_id', $requestId);
        $this->getJson('/api/admin/quiz-generation-requests')->assertOk()
            ->assertJsonPath('0.id', $requestId);
        Queue::assertPushed(GenerateQuizJob::class, 1);
    }

    public function test_instructor_generation_requires_a_published_lesson_and_ready_context(): void
    {
        config(['ai.token' => 'secret']);
        Queue::fake();
        $instructor = User::factory()->create(['role' => 'instructor']);
        $otherInstructor = User::factory()->create(['role' => 'instructor']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $skillsUrl = '/api/instructor/quizzes/generation-skills';
        $generateUrl = "/api/instructor/skills/{$skill->id}/quizzes/generate";

        $otherLesson = Lesson::create([
            'title' => 'Other instructor tables', 'skill_id' => $skill->id, 'instructor_id' => $otherInstructor->id,
            'status' => 'published', 'processing_status' => 'ready', 'transcript' => str_repeat('Other instructor material. ', 5),
        ]);
        $lesson = Lesson::create([
            'title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => $instructor->id,
            'status' => 'draft', 'processing_status' => 'ready', 'transcript' => str_repeat('HTML table rows use tr. ', 5),
        ]);

        $this->actingAs(User::factory()->create(['role' => 'instructor']))->postJson($generateUrl)->assertForbidden();
        $this->actingAs($instructor)->getJson($skillsUrl)->assertExactJson([]);
        $this->postJson($generateUrl)->assertConflict()
            ->assertJsonPath('message', 'An admin must publish one of your lessons for this skill before you can generate an assessment.');
        Queue::assertNothingPushed();

        $lesson->update(['status' => 'published', 'transcript' => null]);
        $this->getJson($skillsUrl)->assertExactJson([]);
        $this->postJson($generateUrl)->assertConflict()
            ->assertJsonPath('message', 'A published lesson with a ready transcript is required.');
        Queue::assertNothingPushed();

        $lesson->update(['transcript' => str_repeat('HTML table rows use tr. ', 5)]);
        $this->getJson($skillsUrl)->assertExactJson([['id' => $skill->id, 'name' => 'HTML']]);
        $requestId = $this->postJson($generateUrl)->assertAccepted()->json('request_id');
        Queue::assertPushed(GenerateQuizJob::class, fn (GenerateQuizJob $job) => $job->skillId === $skill->id && $job->creatorId === $instructor->id);

        Http::fake(['*/internal/v1/quizzes/generate' => Http::response([
            'title' => 'Tables quiz',
            'questions' => $this->checkpointQuestions($skill->id),
        ])]);
        (new GenerateQuizJob($skill->id, $instructor->id, $requestId))->handle();
        Http::assertSent(fn ($request) => $request['lesson_context'] === trim($lesson->transcript) && $request['question_count'] === 20);
        $this->assertSame($lesson->id, Quiz::sole()->source_lesson_id);
        $this->assertNotSame($otherLesson->id, Quiz::sole()->source_lesson_id);
    }

    public function test_custom_count_is_persisted_queued_and_checked_before_saving_a_draft(): void
    {
        config(['ai.token' => 'secret']);
        Queue::fake();
        $creator = User::factory()->create(['role' => 'admin']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        Lesson::create(['title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => $creator->id,
            'status' => 'published', 'processing_status' => 'ready', 'transcript' => str_repeat('HTML table rows use tr. ', 5)]);
        $url = "/api/admin/skills/{$skill->id}/quizzes/generate";
        $id = $this->actingAs($creator)->postJson($url, ['question_count' => 7])->assertAccepted()
            ->assertJsonPath('question_count', 7)->json('request_id');
        $this->postJson($url, ['question_count' => 9])->assertConflict();
        $this->getJson('/api/admin/quiz-generation-requests')->assertJsonPath('0.question_count', 7);
        Queue::assertPushed(GenerateQuizJob::class, 1);
        Http::fake(['*/internal/v1/quizzes/generate' => Http::response([
            'title' => 'Tables quiz', 'questions' => array_slice($this->checkpointQuestions($skill->id), 0, 7),
        ])]);
        (new GenerateQuizJob($skill->id, $creator->id, $id))->handle();
        Http::assertSent(fn ($request) => $request['question_count'] === 7);
        $this->assertSame(7, Quiz::sole()->questions()->count());
        $this->assertSame('draft', Quiz::sole()->status);
        $this->postJson($url, ['question_count' => 7])->assertAccepted()->assertJsonPath('request_id', $id);
    }

    public function test_checkpoint_count_must_be_a_whole_number_from_one_to_forty(): void
    {
        Queue::fake();
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        foreach ([0, 41, 3.5] as $count) {
            $this->postJson("/api/admin/skills/{$skill->id}/quizzes/generate", ['question_count' => $count])
                ->assertUnprocessable()->assertJsonValidationErrors('question_count');
        }
        Queue::assertNothingPushed();
    }

    public function test_generated_quiz_is_an_idempotent_unreviewed_draft(): void
    {
        config(['ai.token' => 'secret', 'billing.enabled' => false]);
        Queue::fake();
        $creator = User::factory()->create(['role' => 'admin']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        Lesson::create(['title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => $creator->id, 'status' => 'published', 'processing_status' => 'ready', 'transcript' => str_repeat('HTML table rows use tr. ', 5)]);
        $questions = $this->checkpointQuestions($skill->id);
        Http::fake(['*/internal/v1/quizzes/generate' => Http::sequence()
            ->push(['title' => 'Tables quiz', 'questions' => array_slice($questions, 0, 19)])
            ->push(['title' => 'Tables quiz', 'questions' => $questions])]);
        $request = QuizGenerationRequest::create([
            'id' => 'd627c659-213c-4b87-9708-2099e2b48622',
            'skill_id' => $skill->id, 'user_id' => $creator->id, 'status' => 'queued',
        ]);
        $job = new GenerateQuizJob($skill->id, $creator->id, $request->id);
        try {
            $job->handle();
            $this->fail('A checkpoint must have exactly 20 questions.');
        } catch (\Illuminate\Validation\ValidationException $failure) {
            $this->assertArrayHasKey('questions', $failure->errors());
            $this->assertDatabaseCount('quizzes', 0);
        }
        $job->handle();
        $job->handle();
        Http::assertSentCount(2);
        $this->assertDatabaseCount('quizzes', 1);
        $this->assertDatabaseCount('quiz_questions', 20);
        $this->assertDatabaseCount('question_options', 60);
        $this->assertDatabaseHas('quizzes', ['status' => 'draft', 'source' => 'ai', 'reviewed_by' => null]);

        $quiz = Quiz::sole();
        $this->assertSame('completed', $request->refresh()->status);
        $this->assertSame($quiz->id, $request->quiz_id);
        $this->actingAs($creator)->getJson('/api/admin/quizzes/generation-skills')
            ->assertJsonPath('skills.0.draft_id', $quiz->id);
        $this->putJson("/api/admin/quizzes/{$quiz->id}", [
            'title' => $quiz->title, 'skill_id' => $skill->id, 'source_lesson_id' => $quiz->source_lesson_id,
            'passing_score' => $quiz->passing_score, 'status' => 'published', 'time_limit_minutes' => $quiz->time_limit_minutes,
            'questions' => $questions,
        ])->assertOk()->assertJsonPath('reviewed_by', $creator->id);
        $this->getJson('/api/admin/quizzes/generation-skills')
            ->assertJsonPath('skills.0.draft_id', null)
            ->assertJsonPath('skills.0.published_id', $quiz->id);
        $newRequest = $this->postJson("/api/admin/skills/{$skill->id}/quizzes/generate")
            ->assertAccepted()->assertJsonPath('status', 'queued')->json('request_id');
        $this->assertNotSame($request->id, $newRequest);
        $this->postJson("/api/admin/skills/{$skill->id}/quizzes/generate")
            ->assertAccepted()->assertJsonPath('request_id', $newRequest);

        $student = User::factory()->create();
        $goal = CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'HTML path', 'slug' => 'html-path']);
        $path->skills()->attach($skill->id, ['is_required' => true]);
        $student->skills()->attach($skill->id, ['mastery_score' => 0.5]);
        $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $this->actingAs($student)->postJson("/api/student/assessments/{$quiz->id}/attempts")
            ->assertCreated()->assertJsonCount(20, 'questions')
            ->assertJsonPath('time_limit_minutes', 20);
    }

    private function checkpointQuestions(int $skillId): array
    {
        return array_map(fn ($position) => [
            'skill_id' => $skillId, 'text' => "Question {$position} about tables?", 'explanation' => 'Use tr.', 'points' => 1,
            'options' => [['text' => 'tr', 'is_correct' => true], ['text' => 'p', 'is_correct' => false], ['text' => 'a', 'is_correct' => false]],
        ], range(1, 20));
    }
}
