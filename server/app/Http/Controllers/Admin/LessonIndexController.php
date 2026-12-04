<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\IndexLessonJob;
use App\Models\Lesson;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class LessonIndexController extends Controller
{
    public function __invoke(Request $request, Lesson $lesson)
    {
        Gate::authorize('update', $lesson);
        abort_unless(config('ai.token'), 503, 'AI service authentication is not configured.');
        $data = $request->validate(['segments' => 'required|array|min:1|max:10000',
            'segments.*.text' => 'required|string|max:12000', 'segments.*.start' => 'required|numeric|min:0|max:86400',
            'segments.*.end' => 'required|numeric|gt:segments.*.start|max:86400']);
        DB::transaction(function () use ($lesson, $data) {
            $lesson = Lesson::lockForUpdate()->findOrFail($lesson->id);
            abort_if($lesson->pending_content_version !== null && $lesson->processing_status !== 'failed', 409, 'An indexing operation is already pending.');
            $version = $lesson->nextContentVersion();
            $lesson->forceFill(['pending_content_version' => $version, 'status' => 'draft', 'processing_status' => 'transcribing',
                'processing_stage' => 'queued', 'processing_error' => null, 'transcription_progress' => null])->save();
            IndexLessonJob::dispatch($lesson->id, $version, $data['segments'])->afterCommit();
        });

        return response()->json(['message' => 'Lesson indexing queued. Publication remains a separate review step.'], 202);
    }
}
