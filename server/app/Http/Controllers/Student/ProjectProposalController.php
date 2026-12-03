<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Jobs\ReviewProjectProposalJob;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProjectProposalController extends Controller
{
    public function index(Request $r)
    {
        return $r->user()->enrollments()->with('path:id,title', 'project')->orderByDesc('id')->get();
    }

    public function store(Request $r)
    {
        $data = $r->validate(['title' => 'required|string|max:150', 'description' => 'required|string|min:30|max:6000']);

        return DB::transaction(function () use ($r, $data) {
            $enrollment = $r->user()->enrollments()->where('status', 'active')->lockForUpdate()->firstOrFail();

            $project = $enrollment->project()->firstOrNew(['enrollment_id' => $enrollment->id]);
            $configured = filled(config('ai.token')) && $enrollment->path->skills()->wherePivot('is_required', true)->exists();
            $project->fill([...$data, 'status' => 'proposed', 'ai_feedback' => null]);
            $project->forceFill(['proposal_revision' => (int) $project->proposal_revision + 1,
                'ai_review_status' => $configured ? 'queued' : 'unavailable', 'ai_review' => null])->save();
            if ($configured) {
                ReviewProjectProposalJob::dispatch($project->id, $project->proposal_revision)->afterCommit();
            }

            return $project;
        });
    }
}
