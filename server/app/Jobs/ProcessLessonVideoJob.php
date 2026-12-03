<?php

namespace App\Jobs;

use App\Models\Lesson;
use App\Notifications\LearningUpdate;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\WithoutOverlapping;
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
        $this->deadline = now()->addHours(3)->getTimestamp();
        $this->onConnection('ai')->onQueue('video-processing');
    }

    public function retryUntil(): \DateTimeInterface
    {
        return \Illuminate\Support\Carbon::createFromTimestamp($this->deadline);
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
        $lesson = Lesson::with('skill')->findOrFail($this->lessonId);
        if ((int) $lesson->pending_content_version !== $this->version) {
            return;
        }
        $client = Http::baseUrl(config('ai.url'))->withToken(config('ai.token'))->acceptJson()->connectTimeout(5)->timeout(20);
        $client->post('/internal/v1/processing/lessons', ['lesson_id' => $lesson->id, 'skill_id' => $lesson->skill_id,
            'content_version' => $this->version, 'media_url' => $lesson->video_playback_url, 'media_key' => $lesson->video_public_id ?: $lesson->video_url, 'lesson_title' => $lesson->title])->throw();
        $state = $client->get('/internal/v1/processing/lessons/'.$lesson->id.'/'.$this->version)->throw()->json();
        $stage = $state['stage'] ?? 'queued';
        if (in_array($stage, ['queued', 'download', 'transcription', 'refinement', 'validation', 'chunks', 'index', 'ready'], true)) {
            Lesson::whereKey($lesson->id)->where('pending_content_version', $this->version)->update(['processing_stage' => $stage, 'processing_error' => null]);
        }
        if (($state['status'] ?? '') === 'failed') {
            Lesson::whereKey($lesson->id)->where('pending_content_version', $this->version)->update(['processing_stage' => 'retrying', 'processing_error' => 'The last attempt failed. An automatic retry is scheduled; saved stages will be reused.']);
            throw new \RuntimeException('Video processing failed; durable checkpoints are retained.');
        }
        if (($state['status'] ?? '') !== 'completed') {
            $this->release(20);

            return;
        }
        if (($state['lesson_id'] ?? null) !== $lesson->id || ($state['content_version'] ?? null) !== $this->version || ($state['stored_count'] ?? 0) < 1 || ! is_string($state['transcript'] ?? null)) {
            throw new \RuntimeException('Invalid processing result.');
        }
        DB::transaction(function () use ($state) {
            $lesson = Lesson::lockForUpdate()->findOrFail($this->lessonId);
            if ((int) $lesson->pending_content_version !== $this->version) {
                return;
            }
            $lesson->forceFill(['content_version' => $this->version, 'pending_content_version' => null, 'transcript' => $state['transcript'], 'processing_stage' => 'ready', 'processing_error' => null, 'processing_status' => 'ready'])->save();
            $lesson->instructor->notify(new LearningUpdate('Lesson ready for review', $lesson->title.' has been transcribed and indexed. Review it before publishing.'));
        });
    }

    public function failed(?\Throwable $exception): void
    {
        DB::transaction(function () {
            $lesson = Lesson::whereKey($this->lessonId)->lockForUpdate()->first();
            if ($lesson && (int) $lesson->pending_content_version === $this->version && $lesson->processing_status !== 'failed') {
                $lesson->forceFill(['processing_status' => 'failed', 'processing_stage' => 'failed', 'processing_error' => 'Video processing could not finish. Retry to resume saved stages.'])->save();
                $lesson->instructor->notify(new LearningUpdate('Video processing needs attention', 'Processing '.$lesson->title.' failed. Open your lessons to retry from saved stages.'));
            }
        });
    }
}
