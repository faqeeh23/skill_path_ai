<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Jobs\ReviewProjectProposalJob;
use App\Services\Learning\ProposalOutcomePolicy;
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
        $data = $r->validate(['title' => 'required|string|max:150', 'description' => 'required|string|min:30|max:6000', 'proposal_revision' => 'sometimes|integer|min:0', 'enrollment_id' => 'sometimes|integer']);

        return DB::transaction(function () use ($r, $data) {
            $enrollment = $r->user()->enrollments()->where('status', 'active')->lockForUpdate()->firstOrFail();

            abort_if(isset($data['enrollment_id']) && (int) $data['enrollment_id'] !== $enrollment->id, 409, 'The active path changed. Reload before submitting this idea.');
            unset($data['enrollment_id']);
            $project = $enrollment->project()->firstOrNew(['enrollment_id' => $enrollment->id]);
            abort_if($project->exists && (! array_key_exists('proposal_revision', $data) || (int) $data['proposal_revision'] !== (int) $project->proposal_revision), 409, 'This idea changed. Reload before revising it.');
            unset($data['proposal_revision']);
            $diagnosis = null;
            try {
                app(ProposalOutcomePolicy::class)->skills($enrollment->path);
                $configured = filled(config('ai.token'));
            } catch (\RuntimeException $error) {
                $configured = false;
                $diagnosis = $error->getMessage();
            }
            $project->fill([...$data, 'status' => 'proposed', 'ai_feedback' => null]);
            $project->forceFill(['proposal_revision' => (int) $project->proposal_revision + 1,
                'ai_review_status' => $configured ? 'queued' : 'unavailable',
                'ai_review' => $diagnosis ? ['error' => $diagnosis, 'outcome_policy' => ProposalOutcomePolicy::POLICY] : null])->save();
            if ($configured) {
                ReviewProjectProposalJob::dispatch($project->id, $project->proposal_revision)->afterCommit();
            }

            return $project;
        });
    }
}
