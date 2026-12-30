<?php

namespace App\Services\Learning;

use App\Jobs\ProcessLessonVideoJob;
use App\Models\Lesson;
use App\Models\User;
use App\Notifications\LearningUpdate;
use App\Services\VideoVerificationService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class LessonEditor
{
    public function __construct(private readonly VideoVerificationService $verification) {}

    public function save(User $actor, Lesson $lesson, array $data): Lesson
    {
        $userId = $actor->id;
        try {
            $record = $lesson->getConnection()->transaction(function () use ($lesson, $data, $actor, $userId) {
                $record = $lesson->exists ? Lesson::query()->lockForUpdate()->findOrFail($lesson->id) : $lesson;
                if ($record->exists) {
                    abort_unless($actor->can('update', $record), 404);
                    $this->checkVersion($record, $data['review_version'] ?? null);
                } else {
                    Gate::forUser($actor)->authorize('create', Lesson::class);
                }
                if ($actor->role === 'instructor') {
                    $data['instructor_id'] = $actor->id;
                    $record->review_required = true;
                }
                unset($data['review_version']);
                if (! $record->exists || (int) $record->skill_id !== (int) $data['skill_id']) {
                    AssessableSkill::assertLeaf((int) $data['skill_id']);
                }
                $record->fill($this->withVerifiedVideo($record, $data, $userId));
                $videoChanged = ! $record->exists || $record->isDirty(['video_public_id', 'video_url']);
                $hasVideo = filled($record->video_public_id) || filled($record->video_url);
                if ($record->exists && $videoChanged) {
                    if ($record->status === 'published') {
                        throw ValidationException::withMessages(['status' => 'Save a replacement video as a draft, then process and review it before publishing.']);
                    }
                    $record->transcript = null;
                    $record->summary = null;
                    // Fence off any delayed job tied to the previous video, even if
                    // this replacement is removed or cannot be queued immediately.
                    $record->forceFill([
                        'cancelled_content_version' => $record->nextContentVersion() - 1 ?: null,
                        'content_version' => null,
                        'pending_content_version' => null,
                        'processing_stage' => null,
                        'processing_error' => null,
                        'transcription_progress' => null,
                    ]);
                }
                if ($record->pending_content_version && ! $videoChanged && $record->isDirty(['title', 'skill_id', 'transcript'])) {
                    throw ValidationException::withMessages(['transcript' => 'Wait for processing to finish before changing the lesson title, skill, or transcript.']);
                }
                // A manual correction has no timestamp mapping to the old vectors.
                // Preserve the text for review and wait for a fresh timed index.
                if ($record->content_version && $record->isDirty('transcript')) {
                    $record->forceFill([
                        'cancelled_content_version' => $record->nextContentVersion() - 1,
                        'content_version' => null,
                        'processing_stage' => null,
                    ]);
                }
                $processing = $record->processing_status ?? 'uploaded';
                if ($record->isDirty(['video_public_id', 'video_url', 'transcript'])) {
                    $processing = $hasVideo && filled($record->transcript) ? 'ready' : 'uploaded';
                }
                $record->processing_status = $processing;
                if ($record->status === 'published') {
                    $this->assertPublishable($actor, $record);
                }
                if ($record->review_submitted_at && $record->isDirty()) {
                    $record->review_submitted_at = null;
                }
                $record->saveOrFail();
                if ($videoChanged && $hasVideo && $record->status === 'draft' && config('ai.token')) {
                    $version = $record->nextContentVersion();
                    $record->forceFill(['pending_content_version' => $version, 'processing_stage' => 'queued', 'processing_error' => null, 'processing_status' => 'transcribing'])->save();
                    ProcessLessonVideoJob::dispatch($record->id, $version)->afterCommit();
                }

                return $record;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['video_public_id' => 'This video is already attached to a lesson.']);
        }

        // Normalize numeric form fields and database defaults before computing the review version.
        return $record->refresh();
    }

    public function submit(User $actor, Lesson $lesson, string $version): Lesson
    {
        return $lesson->getConnection()->transaction(function () use ($actor, $lesson, $version) {
            $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
            abort_unless($actor->role === 'instructor' && $actor->can('update', $current), 404);
            $this->checkVersion($current, $version);
            abort_unless($current->status === 'draft' && ! $current->review_submitted_at, 409, 'Only unsubmitted drafts can be submitted.');
            $this->assertReady($current);
            $current->forceFill(['review_required' => true, 'review_submitted_at' => now()->toDateTimeString(), 'review_feedback' => null])->saveOrFail();

            return $current;
        });
    }

    public function reject(User $actor, Lesson $lesson, string $version, string $feedback): Lesson
    {
        Gate::forUser($actor)->authorize('publish', Lesson::class);

        return $lesson->getConnection()->transaction(function () use ($lesson, $version, $feedback) {
            $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
            $this->checkVersion($current, $version);
            abort_unless($current->status === 'draft' && $current->review_submitted_at, 409, 'Only submitted drafts can be returned.');
            $current->forceFill(['review_submitted_at' => null, 'review_feedback' => $feedback])->saveOrFail();
            $current->instructor->notify(new LearningUpdate('Lesson changes requested', $feedback, '/instructor/lessons?edit='.$current->id));

            return $current;
        });
    }

    public function publish(User $actor, Lesson $lesson, ?string $version): Lesson
    {
        return $lesson->getConnection()->transaction(function () use ($actor, $lesson, $version) {
            $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
            $this->checkVersion($current, $version);
            $this->assertPublishable($actor, $current);
            $current->update(['status' => 'published']);

            return $current;
        });
    }

    private function checkVersion(Lesson $lesson, ?string $version): void
    {
        abort_if(($version !== null || $lesson->review_submitted_at) && $lesson->reviewVersion() !== $version, 409,
            'This lesson changed during review. Reopen it and review the latest version.');
    }

    private function assertPublishable(User $actor, Lesson $lesson): void
    {
        Gate::forUser($actor)->authorize('publish', Lesson::class);
        abort_if($lesson->getOriginal('status') === 'archived', 409, 'Restore this lesson to draft before publishing it.');
        abort_if($lesson->review_feedback !== null, 409, 'Wait for the instructor to resubmit this lesson.');
        abort_if($lesson->review_required && $lesson->getOriginal('status') === 'draft' && ! $lesson->review_submitted_at,
            409, 'Wait for the instructor to submit this draft for review.');
        $this->assertReady($lesson);
    }

    private function assertReady(Lesson $lesson): void
    {
        if ($lesson->processing_status !== 'ready' || $lesson->pending_content_version || ! filled($lesson->transcript)
            || (! filled($lesson->video_public_id) && ! filled($lesson->video_url))) {
            throw ValidationException::withMessages(['status' => 'The lesson video and transcript must be ready for review.']);
        }
    }

    private function withVerifiedVideo(Lesson $lesson, array $data, int $userId): array
    {
        $publicId = array_key_exists('video_public_id', $data) ? $data['video_public_id'] : $lesson->video_public_id;
        if ($publicId === null) {
            return $data;
        }

        $data['video_url'] = null;
        if ($publicId === $lesson->video_public_id) {
            unset($data['duration_seconds']);

            return $data;
        }

        $video = $this->verification->verify($publicId, $userId);
        $data['video_public_id'] = $video['video_public_id'];
        $data['duration_seconds'] = $video['duration_seconds'];

        return $data;
    }
}
