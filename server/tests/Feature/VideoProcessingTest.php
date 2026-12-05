<?php

namespace Tests\Feature;

use App\Jobs\ProcessLessonVideoJob;
use App\Models\Lesson;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class VideoProcessingTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_quick_publish_requires_a_ready_video(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $instructor = User::factory()->create(['role' => 'instructor']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create([
            'title' => 'HTML', 'skill_id' => $skill->id, 'instructor_id' => $instructor->id,
            'video_url' => 'https://legacy.example.test/html.mp4', 'processing_status' => 'transcribing',
        ]);
        $url = "/api/admin/lessons/{$lesson->id}/publish";

        $this->actingAs($instructor)->patchJson($url)->assertForbidden();
        $this->actingAs($admin)->patchJson($url)->assertUnprocessable();
        $lesson->update(['processing_status' => 'ready', 'transcript' => 'A processed transcript.']);
        $this->patchJson($url)->assertOk()->assertJsonPath('status', 'published');
        $this->assertDatabaseHas('lessons', ['id' => $lesson->id, 'status' => 'published', 'transcript' => 'A processed transcript.']);
    }

    public function test_admin_can_stop_and_restart_processing_without_reusing_the_cancelled_version(): void
    {
        config(['ai.token' => 'test-token']);
        $admin = User::factory()->create(['role' => 'admin']);
        $instructor = User::factory()->create(['role' => 'instructor']);
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create([
            'title' => 'HTML', 'skill_id' => $skill->id, 'instructor_id' => $instructor->id,
            'video_url' => 'https://legacy.example.test/html.mp4', 'processing_status' => 'transcribing',
        ]);
        $lesson->forceFill(['pending_content_version' => 2])->save();
        $url = "/api/admin/lessons/{$lesson->id}";
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(['*/internal/v1/processing/lessons/*/2' => Http::response('', 204)]);

        $this->actingAs($instructor)->deleteJson($url.'/process')->assertForbidden();
        $this->actingAs($admin)->deleteJson($url)->assertConflict();
        $this->deleteJson($url.'/process')->assertOk()->assertJsonPath('processing_stage', 'cancelled');
        Http::assertSent(fn ($request) => $request->method() === 'DELETE' && str_ends_with($request->url(), "/{$lesson->id}/2"));
        $this->postJson($url.'/process')->assertAccepted();
        Queue::assertPushed(ProcessLessonVideoJob::class, fn ($job) => $job->version === 3);
        (new ProcessLessonVideoJob($lesson->id, 2))->handle();
        Http::assertSentCount(1);
    }

    public function test_admin_can_delete_unused_lessons_and_archive_assigned_lessons(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $instructor = User::factory()->create(['role' => 'instructor']);
        $student = User::factory()->create();
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $draft = Lesson::create(['title' => 'Draft', 'skill_id' => $skill->id, 'instructor_id' => $instructor->id]);
        $published = Lesson::create([
            'title' => 'Published', 'skill_id' => $skill->id, 'instructor_id' => $instructor->id,
            'status' => 'published', 'processing_status' => 'ready',
        ]);
        $goal = \App\Models\CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $enrollment = $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $assignment = $enrollment->pathItems()->create(['lesson_id' => $published->id, 'sequence' => 1]);

        $this->actingAs($admin)->deleteJson("/api/admin/lessons/{$draft->id}")->assertNoContent();
        $this->assertModelMissing($draft);
        $url = "/api/admin/lessons/{$published->id}";
        $this->deleteJson($url)->assertConflict();
        $this->patchJson($url.'/archive')->assertOk()->assertJsonPath('status', 'archived');
        $this->assertModelExists($assignment);
        $this->actingAs($student)->getJson("/api/student/lessons/{$published->id}")->assertNotFound();
    }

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

    public function test_full_ai_capacity_defers_a_requested_retry_without_marking_an_outage(): void
    {
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $lesson = Lesson::create([
            'title' => 'HTML lesson', 'skill_id' => $skill->id, 'instructor_id' => User::factory()->create(['role' => 'instructor'])->id,
            'video_url' => 'https://res.cloudinary.com/test/video/upload/html.mp4', 'processing_status' => 'transcribing',
        ]);
        $lesson->forceFill(['pending_content_version' => 1, 'processing_stage' => 'queued'])->save();
        Http::preventStrayRequests();
        Http::fake([
            '*/internal/v1/processing/lessons/*' => Http::response(['status' => 'failed', 'stage' => 'refinement']),
            '*/internal/v1/processing/lessons' => Http::sequence()->push(['detail' => 'Processing capacity is busy'], 429)
                ->push(['status' => 'queued', 'stage' => 'queued'], 202),
        ]);
        $first = $this->createMock(Job::class);
        $first->method('attempts')->willReturn(1);
        $first->expects($this->once())->method('release')->with(60);
        $job = new ProcessLessonVideoJob($lesson->id, 1);
        $job->setJob($first);
        $job->handle();
        $this->assertDatabaseHas('lessons', [
            'id' => $lesson->id, 'processing_status' => 'transcribing', 'processing_stage' => 'waiting_for_capacity', 'processing_error' => null,
        ]);

        $next = $this->createMock(Job::class);
        $next->method('attempts')->willReturn(2);
        $next->expects($this->once())->method('release')->with(20);
        $job->setJob($next);
        $job->handle();
        Http::assertSentCount(4);
        $retries = Http::recorded(fn ($request) => $request->method() === 'POST' && $request['retry_failed']);
        $this->assertCount(2, $retries);
        $this->assertSame('queued', $lesson->fresh()->processing_stage);
    }
}
