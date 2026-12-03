<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateQuizJob;
use App\Models\Skill;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class GenerateQuizController extends Controller
{
    public function __invoke(Request $request, Skill $skill)
    {
        abort_unless(config('ai.token'), 503, 'AI service is not configured.');
        abort_unless($skill->lessons()->where('status', 'published')->where('processing_status', 'ready')->whereNotNull('transcript')->exists(), 409, 'Published lesson context is required.');
        $key = (string) Str::uuid();
        GenerateQuizJob::dispatch($skill->id, $request->user()->id, $key)->afterCommit();

        return response()->json(['request_id' => $key, 'message' => 'Quiz generation queued. Review the draft in quiz management before publishing.'], 202);
    }
}
