<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessLessonVideoJob;
use App\Models\Lesson;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ProcessVideoController extends Controller
{
    public function __invoke(Lesson $lesson)
    {
        Gate::authorize('update', $lesson);
        abort_unless(config('ai.token'), 503, 'AI processing is not configured.');
        abort_unless($lesson->video_public_id || $lesson->video_url, 422, 'Upload a video before processing.');
        DB::transaction(function () use ($lesson) {
            $lesson = Lesson::lockForUpdate()->findOrFail($lesson->id);
            abort_if($lesson->pending_content_version && $lesson->processing_status !== 'failed', 409, 'Processing is already in progress.');
            $version = $lesson->processing_status === 'failed' && $lesson->pending_content_version ? $lesson->pending_content_version : ((int) $lesson->content_version + 1);
            $lesson->forceFill(['pending_content_version' => $version, 'processing_stage' => 'queued', 'processing_error' => null, 'processing_status' => 'transcribing', 'status' => 'draft'])->save();
            ProcessLessonVideoJob::dispatch($lesson->id, $version)->afterCommit();
        });

        return response()->json(['message' => 'Video processing queued. The transcript and index will be prepared automatically.'], 202);
    }
}
