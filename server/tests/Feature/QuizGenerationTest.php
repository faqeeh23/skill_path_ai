<?php

namespace Tests\Feature;

use App\Jobs\GenerateQuizJob;
use App\Models\Lesson;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class QuizGenerationTest extends TestCase
{
    use RefreshDatabase;

    public function test_generated_quiz_is_an_idempotent_unreviewed_draft(): void
    {
        config(['ai.token' => 'secret']);
        $creator = User::factory()->create(['role' => 'admin']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        Lesson::create(['title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => $creator->id, 'status' => 'published', 'processing_status' => 'ready', 'transcript' => str_repeat('HTML table rows use tr. ', 5)]);
        Http::fake(['*/internal/v1/quizzes/generate' => Http::response(['title' => 'Tables quiz', 'questions' => [['skill_id' => $skill->id, 'text' => 'Which element defines a row?', 'explanation' => 'tr creates a table row.', 'points' => 2, 'options' => [['text' => 'tr', 'is_correct' => true], ['text' => 'span', 'is_correct' => false], ['text' => 'a', 'is_correct' => false]]]]])]);
        $job = new GenerateQuizJob($skill->id, $creator->id, 'd627c659-213c-4b87-9708-2099e2b48622');
        $job->handle();
        $job->handle();
        Http::assertSentCount(1);
        $this->assertDatabaseCount('quizzes', 1);
        $this->assertDatabaseCount('question_options', 3);
        $this->assertDatabaseHas('quizzes', ['status' => 'draft', 'source' => 'ai', 'reviewed_by' => null]);
    }
}
