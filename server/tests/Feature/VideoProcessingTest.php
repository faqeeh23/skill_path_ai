<?php

namespace Tests\Feature;

use App\Jobs\ProcessLessonVideoJob;
use App\Models\Lesson;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class VideoProcessingTest extends TestCase
{
    use RefreshDatabase;

    public function test_verified_processing_activates_once_and_stale_jobs_cannot_replace_it(): void
    {
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create(['title' => 'HTML lesson', 'skill_id' => $skill->id, 'instructor_id' => User::factory()->create(['role' => 'instructor'])->id, 'video_url' => 'https://res.cloudinary.com/test/video/upload/html.mp4', 'status' => 'draft', 'processing_status' => 'transcribing']);
        $lesson->forceFill(['pending_content_version' => 2])->save();
        Http::preventStrayRequests();
        Http::fake(['*/internal/v1/processing/lessons' => Http::response(['status' => 'completed'], 202), '*/internal/v1/processing/lessons/*' => Http::response(['status' => 'completed', 'lesson_id' => $lesson->id, 'content_version' => 2, 'stored_count' => 3, 'transcript' => 'Verified transcript.'])]);
        $job = new ProcessLessonVideoJob($lesson->id, 2);
        $job->handle();
        $job->handle();
        Http::assertSentCount(1);
        $this->assertDatabaseHas('lessons', ['id' => $lesson->id, 'content_version' => 2, 'pending_content_version' => null, 'status' => 'draft', 'processing_stage' => 'ready']);
        $this->assertDatabaseCount('notifications', 1);
        $lesson->refresh()->forceFill(['pending_content_version' => 3, 'processing_status' => 'transcribing'])->save();
        $job->failed(new \RuntimeException('Old failure'));
        $this->assertSame('transcribing', $lesson->fresh()->processing_status);
        $new = new ProcessLessonVideoJob($lesson->id, 3);
        $new->failed(new \RuntimeException('Dependency unavailable'));
        $new->failed(new \RuntimeException('Duplicate failure'));
        $this->assertSame('failed', $lesson->fresh()->processing_status);
        $this->assertDatabaseCount('notifications', 2);
    }

    public function test_a_failed_ai_attempt_is_terminal_until_an_explicit_retry(): void
    {
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create(['title' => 'Arabic lesson', 'skill_id' => $skill->id, 'instructor_id' => User::factory()->create(['role' => 'instructor'])->id, 'status' => 'draft', 'processing_status' => 'transcribing']);
        $lesson->forceFill(['pending_content_version' => 1])->save();
        Http::fake(['*/internal/v1/processing/lessons/*' => Http::response(['status' => 'failed', 'stage' => 'transcription'])]);
        $queue = $this->createMock(Job::class);
        $queue->method('attempts')->willReturn(2);
        $job = new ProcessLessonVideoJob($lesson->id, 1);
        $job->setJob($queue);
        $job->handle();
        Http::assertSentCount(1);
        Http::assertNotSent(fn ($request) => $request->method() === 'POST');
        $this->assertDatabaseHas('lessons', ['id' => $lesson->id, 'processing_status' => 'failed', 'pending_content_version' => 1]);
        $this->assertDatabaseCount('notifications', 1);
    }
}
