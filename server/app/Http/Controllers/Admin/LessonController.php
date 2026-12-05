<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessLessonVideoJob;
use App\Models\Lesson;
use App\Services\Learning\AssessableSkill;
use App\Services\VideoVerificationService;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Database\ForeignKeyConstraintViolationException;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class LessonController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:draft,published,archived'],
            'instructor_id' => ['nullable', 'integer'],
            'skill_id' => ['nullable', 'integer'],
        ]);

        return Lesson::select('id', 'title', 'skill_id', 'instructor_id', 'difficulty_level', 'processing_status', 'processing_stage', 'status')
            ->with('skill:id,name,icon_url', 'instructor:id,name')
            ->withCount('pathItems', 'guidedPaths', 'generatedQuizzes')->withExists('tutorMessages')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('title', 'like', "%{$search}%"))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['instructor_id'] ?? null, fn ($query, $id) => $query->where('instructor_id', $id))
            ->when($filters['skill_id'] ?? null, fn ($query, $id) => $query->where('skill_id', $id))
            ->orderBy('title')->orderBy('id')->paginate(20);
    }

    public function show(Lesson $lesson)
    {
        return $lesson->load('skill:id,name,icon_url', 'instructor:id,name')
            ->loadCount('pathItems', 'guidedPaths', 'generatedQuizzes')->loadExists('tutorMessages')->append('video_playback_url');
    }

    public function store(Request $request, VideoVerificationService $verification)
    {
        return response()->json($this->save($request, new Lesson, $verification), 201);
    }

    public function update(Request $request, Lesson $lesson, VideoVerificationService $verification)
    {
        return $this->save($request, $lesson, $verification);
    }

    public function archive(Lesson $lesson)
    {
        Gate::authorize('update', $lesson);
        $lesson->getConnection()->transaction(function () use ($lesson) {
            $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
            abort_if($current->processing_status === 'transcribing', 409, 'Stop processing before archiving this lesson.');
            $current->update(['status' => 'archived']);
        });

        return $this->show($lesson->refresh());
    }

    public function publish(Lesson $lesson)
    {
        Gate::authorize('update', $lesson);
        $published = $lesson->getConnection()->transaction(function () use ($lesson) {
            $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
            abort_if($current->status === 'archived', 409, 'Restore this lesson to draft before publishing it.');
            $this->ensureReadyToPublish($current);
            $current->update(['status' => 'published']);

            return $current;
        });

        return $this->show($published);
    }

    public function destroy(Lesson $lesson)
    {
        Gate::authorize('delete', $lesson);
        $linkedMessage = 'This lesson is linked to learner assignments, tutor history, a path, or an assessment. Archive it to preserve those records.';
        try {
            $lesson->getConnection()->transaction(function () use ($lesson, $linkedMessage) {
                $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
                abort_if($current->processing_status === 'transcribing', 409, 'Stop processing before deleting this lesson.');
                abort_if($current->pathItems()->exists() || $current->tutorMessages()->exists()
                    || $current->guidedPaths()->exists() || $current->generatedQuizzes()->exists(), 409, $linkedMessage);
                $current->deleteOrFail();
            });
        } catch (ForeignKeyConstraintViolationException) {
            abort(409, $linkedMessage);
        }

        return response()->noContent();
    }

    private function save(Request $request, Lesson $lesson, VideoVerificationService $verification): Lesson
    {
        $media = ['nullable', 'url:https', 'max:255', 'regex:~^https://res\.cloudinary\.com/[^/]+/%s/upload/~i'];
        $thumbnail = $media;
        $thumbnail[3] = sprintf($media[3], 'image');
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:15000'],
            'skill_id' => ['required', 'integer', 'exists:skills,id'],
            'instructor_id' => ['required', 'integer', Rule::exists('users', 'id')->where('role', 'instructor')],
            'difficulty_level' => ['nullable', 'in:beginner,intermediate,advanced'],
            'status' => ['required', 'in:draft,published,archived'],
            'video_public_id' => ['nullable', 'string', 'max:255', Rule::unique('lessons', 'video_public_id')->ignore($lesson->id)],
            'video_url' => ['bail', 'nullable', 'url:https', 'max:255', function (string $attribute, string $value, Closure $fail) use ($lesson): void {
                if ($value !== $lesson->video_url && ! preg_match('~^https://res\.cloudinary\.com/[^/]+/video/upload/~i', $value)) {
                    $fail('Use the uploader to attach a video, or enter a public Cloudinary video URL.');
                }
            }],
            'thumbnail_url' => $thumbnail,
            'duration_seconds' => ['nullable', 'integer', 'min:1', 'max:2147483647'],
            'transcript' => ['nullable', 'string', 'max:200000'],
            'summary' => ['nullable', 'string', 'max:10000'],
        ]);

        $userId = $request->user()->id;
        if (! $lesson->exists || (int) $lesson->skill_id !== (int) $data['skill_id']) {
            AssessableSkill::assertLeaf((int) $data['skill_id']);
        }
        try {
            $record = $lesson->getConnection()->transaction(function () use ($lesson, $data, $verification, $userId) {
                $record = $lesson->exists ? Lesson::query()->lockForUpdate()->findOrFail($lesson->id) : $lesson;
                $record->fill($this->withVerifiedVideo($record, $data, $verification, $userId));
                $videoChanged = ! $record->exists || $record->isDirty(['video_public_id', 'video_url']);
                $hasVideo = filled($record->video_public_id) || filled($record->video_url);
                if ($record->exists && $videoChanged) {
                    if ($record->status === 'published') {
                        throw ValidationException::withMessages(['status' => 'Save a replacement video as a draft, then process and review it before publishing.']);
                    }
                    $record->transcript = null;
                    $record->summary = null;
                }
                if ($record->pending_content_version && ! $videoChanged && $record->isDirty(['title', 'skill_id', 'transcript'])) {
                    throw ValidationException::withMessages(['transcript' => 'Wait for processing to finish before changing the lesson title, skill, or transcript.']);
                }
                $processing = $record->processing_status ?? 'uploaded';
                if ($record->isDirty(['video_public_id', 'video_url', 'transcript'])) {
                    $processing = $hasVideo && filled($record->transcript) ? 'ready' : 'uploaded';
                }
                $record->processing_status = $processing;
                if ($record->status === 'published') {
                    $this->ensureReadyToPublish($record);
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

        return $this->show($record);
    }

    private function ensureReadyToPublish(Lesson $lesson): void
    {
        if ($lesson->processing_status !== 'ready' || $lesson->pending_content_version
            || (! filled($lesson->video_public_id) && ! filled($lesson->video_url))) {
            throw ValidationException::withMessages(['status' => 'Publish a lesson after its video and transcript are ready.']);
        }
    }

    private function withVerifiedVideo(Lesson $lesson, array $data, VideoVerificationService $verification, int $userId): array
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

        $video = $verification->verify($publicId, $userId);
        $data['video_public_id'] = $video['video_public_id'];
        $data['duration_seconds'] = $video['duration_seconds'];

        return $data;
    }
}
