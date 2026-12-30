<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessLessonVideoJob;
use App\Models\Lesson;
use Illuminate\Http\Client\HttpClientException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Http;

class ProcessVideoController extends Controller
{
    public function __invoke(Lesson $lesson)
    {
        Gate::authorize('update', $lesson);
        abort_unless(config('ai.token'), 503, 'AI processing is not configured.');
        abort_unless($lesson->video_public_id || $lesson->video_url, 422, 'Upload a video before processing.');
        DB::transaction(function () use ($lesson) {
            $lesson = Lesson::lockForUpdate()->findOrFail($lesson->id);
            Gate::authorize('update', $lesson);
            if (request()->user()->role === 'instructor') {
                $lesson->review_required = true;
            }
            abort_if($lesson->pending_content_version && $lesson->processing_status !== 'failed', 409, 'Processing is already in progress.');
            $version = $lesson->processing_status === 'failed' && $lesson->pending_content_version ? $lesson->pending_content_version : $lesson->nextContentVersion();
            $lesson->forceFill(['pending_content_version' => $version, 'processing_stage' => 'queued', 'processing_error' => null, 'processing_status' => 'transcribing', 'status' => 'draft'])->save();
            ProcessLessonVideoJob::dispatch($lesson->id, $version)->afterCommit();
        });

        return response()->json(['message' => 'Video processing queued. The transcript and index will be prepared automatically.'], 202);
    }

    public function cancel(Lesson $lesson)
    {
        Gate::authorize('update', $lesson);
        DB::transaction(function () use ($lesson) {
            $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
            abort_unless($current->processing_status === 'transcribing', 409, 'This lesson is no longer processing. Refresh to see its current status.');
            $version = $current->pending_content_version;
            if ($version) {
                try {
                    Http::baseUrl(config('ai.url'))->withToken(config('ai.token'))->connectTimeout(2)->timeout(5)
                        ->delete('/internal/v1/processing/lessons/'.$current->id.'/'.$version)->throw();
                } catch (HttpClientException) {
                    abort(503, 'The processing service could not confirm the stop request. Try again.');
                }
            }

            $current->forceFill([
                'cancelled_content_version' => max((int) $current->cancelled_content_version, (int) $version) ?: null,
                'pending_content_version' => null,
                'processing_status' => $current->content_version && filled($current->transcript) ? 'ready' : 'uploaded',
                'processing_stage' => 'cancelled',
                'processing_error' => null,
                'transcription_progress' => null,
            ])->save();
        });

        return $lesson->refresh()->loadEditorDetails();
    }
}
