<?php

namespace App\Jobs;

use App\Models\Lesson;
use App\Notifications\LearningUpdate;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\Client\HttpClientException;
use Illuminate\Queue\Middleware\WithoutOverlapping;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class ProcessLessonVideoJob implements ShouldQueue
{
    use Queueable;

    public int $timeout = 50;

    public int $tries = 250;

    public int $deadline;

    public function __construct(public int $lessonId, public int $version)
    {
        $this->deadline = now()->addDay()->getTimestamp();
        $this->onConnection('ai')->onQueue('video-processing');
    }

    public function retryUntil(): \DateTimeInterface
    {
        return Carbon::createFromTimestamp($this->deadline);
    }

    public function backoff(): array
    {
        return [20, 60, 120];
    }

    public function middleware(): array
    {
        return [(new WithoutOverlapping('video-processing:'.$this->lessonId))->releaseAfter(20)->expireAfter(70)];
    }

    public function handle(): void
    {
        $lesson = Lesson::with('skill')->find($this->lessonId);
        if (! $lesson || (int) $lesson->pending_content_version !== $this->version) {
            return;
        }
        $client = Http::baseUrl(config('ai.url'))->withToken(config('ai.token'))->acceptJson()->connectTimeout(5)->timeout(20);
        try {
            $state = $client->get('/internal/v1/processing/lessons/'.$lesson->id.'/'.$this->version)->throw()->json();
            $retryFailed = $this->attempts() === 1 || $lesson->processing_stage === 'waiting_for_capacity';
            if (in_array($state['status'] ?? '', ['not_started', 'interrupted'], true) || ($retryFailed && ($state['status'] ?? '') === 'failed')) {
                $submission = $client->post('/internal/v1/processing/lessons', ['lesson_id' => $lesson->id, 'skill_id' => $lesson->skill_id,
                    'content_version' => $this->version, 'media_url' => $lesson->video_playback_url, 'media_key' => $lesson->video_public_id ?: $lesson->video_url,
                    'lesson_title' => $lesson->title, 'generate_summary' => blank($lesson->summary), 'retry_failed' => $retryFailed]);
                if ($submission->tooManyRequests()) {
                    Lesson::whereKey($lesson->id)->where('pending_content_version', $this->version)->update([
                        'processing_stage' => 'waiting_for_capacity', 'processing_error' => null, 'transcription_progress' => null,
                    ]);
                    $this->release(60);

                    return;
                }
                $state = $submission->throw()->json();
            }
        } catch (HttpClientException $error) {
            Lesson::whereKey($lesson->id)->where('pending_content_version', $this->version)->update(['processing_stage' => 'retrying', 'processing_error' => 'The AI service is temporarily unavailable. Processing will retry automatically.']);
            throw $error;
        }
        if (! in_array($state['status'] ?? null, ['queued', 'processing', 'completed', 'failed'], true)) {
            // A locally cancelled version has no pending activation. An unexpected
            // cancellation or malformed upstream state must not poll forever.
            $this->failed(new \RuntimeException('Unexpected processing state.'));

            return;
        }
        if (($state['status'] ?? '') === 'failed') {
            $this->failed(new \RuntimeException('Video processing failed.'));

            return;
        }
        if (($state['status'] ?? '') !== 'completed') {
            $stage = $state['stage'] ?? 'queued';
            if (in_array($stage, ['queued', 'download', 'transcription', 'refinement', 'validation', 'summary', 'chunks', 'index'], true)) {
                Lesson::whereKey($lesson->id)->where('pending_content_version', $this->version)->update(['processing_stage' => $stage, 'processing_error' => null,
                    'transcription_progress' => $stage === 'transcription' && is_numeric($state['progress_percent'] ?? null) ? max(0, min(100, (int) $state['progress_percent'])) : null]);
            }
            $this->release(20);

            return;
        }
        if (($state['lesson_id'] ?? null) !== $lesson->id || ($state['content_version'] ?? null) !== $this->version
            || ! is_int($state['stored_count'] ?? null) || $state['stored_count'] < 1
            || ! is_string($state['transcript'] ?? null) || blank($state['transcript'])
            || (isset($state['summary']) && (! is_string($state['summary']) || blank($state['summary']) || mb_strlen($state['summary']) > 10000))) {
            $this->failed(new \RuntimeException('Invalid processing result.'));

            return;
        }
        DB::transaction(function () use ($state) {
            $lesson = Lesson::lockForUpdate()->find($this->lessonId);
            if (! $lesson || (int) $lesson->pending_content_version !== $this->version) {
                return;
            }
            if (blank($lesson->summary) && isset($state['summary'])) {
                $lesson->summary = trim($state['summary']);
            }
            $lesson->forceFill(['content_version' => $this->version, 'pending_content_version' => null, 'transcript' => $state['transcript'], 'processing_stage' => 'ready', 'processing_error' => null, 'processing_status' => 'ready', 'transcription_progress' => null])->save();
            $lesson->instructor->notify(new LearningUpdate('Lesson ready for review', $lesson->title.' has been transcribed and indexed. Review it before publishing.', '/instructor/lessons?edit='.$lesson->id));
        });
    }

    public function failed(?\Throwable $exception): void
    {
        DB::transaction(function () {
            $lesson = Lesson::whereKey($this->lessonId)->lockForUpdate()->first();
            if ($lesson && (int) $lesson->pending_content_version === $this->version && $lesson->processing_status !== 'failed') {
                $lesson->forceFill(['processing_status' => 'failed', 'processing_stage' => 'failed', 'processing_error' => 'Video processing could not finish. Retry to resume saved stages.'])->save();
                $lesson->instructor->notify(new LearningUpdate('Video processing needs attention', 'Processing '.$lesson->title.' failed. Open video processing to retry from saved stages.', '/instructor/resources?filter=failed'));
            }
        });
    }
}
