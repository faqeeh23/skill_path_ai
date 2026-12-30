<?php

namespace Tests\Feature;

use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Skill;
use App\Models\User;
use App\Services\Learning\MasteryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class LearningIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_ema_preserves_unassessed_state_and_uses_the_new_evidence(): void
    {
        $service = new MasteryService;
        $this->assertSame(0.8, $service->update(null, 0.8));
        $this->assertEqualsWithDelta(0.52, $service->update(0.4, 0.8), 0.0001);
    }

    public function test_tutor_requires_an_enrollment_and_uses_trusted_lesson_metadata(): void
    {
        Http::preventStrayRequests();
        config(['ai.token' => 'integration-secret']);
        $student = User::factory()->create();
        $skill = Skill::create(['name' => 'HTML', 'slug' => 'html']);
        $goal = CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $lesson = Lesson::create(['title' => 'Tables', 'skill_id' => $skill->id, 'instructor_id' => User::factory()->create(['role' => 'instructor'])->id,
            'video_url' => 'https://example.test/tables.mp4',
            'status' => 'published', 'processing_status' => 'ready', 'transcript' => 'Private teaching transcript', 'summary' => 'Private teaching summary']);
        $lesson->forceFill(['content_version' => 2])->save();
        $this->actingAs($student)->postJson("/api/student/lessons/{$lesson->id}/tutor/messages", ['question' => 'Explain colspan'])->assertNotFound();
        $enrollment = $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $enrollment->pathItems()->create(['lesson_id' => $lesson->id, 'sequence' => 1]);
        $this->getJson("/api/student/lessons/{$lesson->id}")->assertOk()
            ->assertJsonPath('lesson.content_version', 2)
            ->assertJsonMissingPath('lesson.transcript')
            ->assertJsonMissingPath('lesson.summary');
        Http::fake(['*/internal/v1/tutor/answer' => Http::response(['answer' => 'Merge columns.', 'status' => 'answered', 'lesson_id' => $lesson->id, 'content_version' => 2,
            'sources' => [['source_id' => 'C1', 'lesson_id' => $lesson->id, 'content_version' => 2, 'start' => 0, 'end' => 10]]])]);
        $this->postJson("/api/student/lessons/{$lesson->id}/tutor/messages", ['question' => 'Explain colspan', 'content_version' => 999])->assertCreated();
        Http::assertSent(fn ($request) => $request['content_version'] === 2 && $request['lesson_id'] === $lesson->id);
        $this->assertDatabaseCount('tutor_messages', 2);
        $this->getJson("/api/student/lessons/{$lesson->id}/tutor/messages")->assertOk()->assertJsonPath('messages.1.sources.0.content_version', 2)->assertJsonPath('messages.1.sources.0.start', 0);
        $this->actingAs(User::factory()->create())->getJson("/api/student/lessons/{$lesson->id}/tutor/messages")->assertNotFound();
    }
}
