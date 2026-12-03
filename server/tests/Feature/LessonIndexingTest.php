<?php

namespace Tests\Feature;

use App\Jobs\IndexLessonJob;
use App\Models\Lesson;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class LessonIndexingTest extends TestCase
{
    use RefreshDatabase;

    public function test_index_activation_is_verified_versioned_and_idempotent(): void
    {
        config(['ai.token' => 'secret']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create(['title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => User::factory()->create(['role' => 'instructor'])->id,
            'status' => 'draft', 'processing_status' => 'transcribing']);
        $lesson->forceFill(['pending_content_version' => 1])->save();
        Http::fake(['*/internal/v1/lessons/index' => Http::response(['status' => 'indexed', 'lesson_id' => $lesson->id,
            'content_version' => 1, 'stored_count' => 2])]);
        $job = new IndexLessonJob($lesson->id, 1, [['text' => 'A table has rows.', 'start' => 0, 'end' => 5]]);
        $job->handle();
        $job->handle();
        Http::assertSentCount(1);
        $this->assertDatabaseHas('lessons', ['id' => $lesson->id, 'content_version' => 1, 'pending_content_version' => null,
            'processing_status' => 'ready', 'status' => 'draft']);
    }
}
