<?php

namespace App\Jobs;

use App\Models\Lesson;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\WithoutOverlapping;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class IndexLessonJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 310;

    public function __construct(public int $lessonId, public int $version, public array $segments)
    {
        $this->onConnection('ai')->onQueue('lesson-indexing');
    }

    public function backoff(): array
    {
        return [15, 60, 180];
    }

    public function middleware(): array
    {
        return [(new WithoutOverlapping('lesson-index:'.$this->lessonId))->releaseAfter(30)->expireAfter(340)];
    }

    public function handle(): void
    {
        $lesson = Lesson::find($this->lessonId);
        if (! $lesson || (int) $lesson->pending_content_version !== $this->version || (int) $lesson->content_version === $this->version) {
            return;
        }
        if (! config('ai.token')) {
            throw new \RuntimeException('AI service authentication is not configured.');
        }
        $result = Http::baseUrl(config('ai.url'))->withToken(config('ai.token'))->acceptJson()->connectTimeout(5)->timeout(300)
            ->post('/internal/v1/lessons/index', ['lesson_id' => $lesson->id, 'skill_id' => $lesson->skill_id,
                'content_version' => $this->version, 'segments' => $this->segments])->throw()->json();
        if (($result['status'] ?? '') !== 'indexed' || ! is_int($result['stored_count'] ?? null) || $result['stored_count'] < 1
            || ($result['lesson_id'] ?? null) !== $lesson->id || ($result['content_version'] ?? null) !== $this->version) {
            throw new \RuntimeException('Index verification failed.');
        }
        DB::transaction(function () {
            $lesson = Lesson::lockForUpdate()->find($this->lessonId);
            if (! $lesson || (int) $lesson->pending_content_version !== $this->version) {
                return;
            }
            $lesson->forceFill(['content_version' => $this->version, 'pending_content_version' => null,
                'processing_status' => 'ready', 'processing_stage' => 'ready', 'transcript' => implode("\n", array_column($this->segments, 'text'))])->save();
        });
    }

    public function failed(?\Throwable $exception): void
    {
        Lesson::whereKey($this->lessonId)->where('pending_content_version', $this->version)
            ->update(['processing_status' => 'failed', 'processing_stage' => 'failed']);
    }
}
