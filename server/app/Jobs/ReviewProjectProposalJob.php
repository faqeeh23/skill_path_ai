<?php

namespace App\Jobs;

use App\Models\Project;
use App\Notifications\LearningUpdate;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\WithoutOverlapping;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

class ReviewProjectProposalJob implements ShouldQueue
{
    use Queueable;

    public int $timeout = 310;
    public int $tries = 3;

    public function __construct(public int $projectId, public int $revision)
    {
        $this->onConnection('ai')->onQueue('proposal-review');
    }

    public function backoff(): array
    {
        return [30, 90];
    }

    public function middleware(): array
    {
        return [(new WithoutOverlapping('proposal-review:'.$this->projectId))->releaseAfter(20)->expireAfter(340)];
    }

    public function handle(): void
    {
        $project = Project::with('enrollment.path')->findOrFail($this->projectId);
        if ($project->proposal_revision !== $this->revision || $project->ai_review_status !== 'queued') {
            return;
        }
        $skills = $project->enrollment->path->skills()->wherePivot('is_required', true)->get(['skills.id', 'skills.name']);
        if ($skills->isEmpty() || ! config('ai.token')) {
            throw new \RuntimeException('Required skills and configured AI are needed for proposal review.');
        }
        $data = Http::baseUrl(config('ai.url'))->withToken(config('ai.token'))->acceptJson()->connectTimeout(5)->timeout(300)
            ->post('/internal/v1/proposals/review', ['title' => $project->title, 'description' => $project->description,
                'required_skills' => $skills->map->only(['id', 'name'])->values()->all()])->throw()->json();
        $data = Validator::make($data, ['summary' => 'required|string|min:10|max:2000',
            'evidence' => 'present|array|max:100', 'evidence.*.skill_id' => 'required|integer|distinct|in:'.$skills->pluck('id')->join(','),
            'evidence.*.proposal_quote' => 'required|string|min:5|max:1000',
            'improvements' => 'present|array|max:10', 'improvements.*' => 'required|string|max:1500',
            'milestones' => 'required|array|min:1|max:8', 'milestones.*' => 'required|string|max:1500'])->validate();
        $source = mb_strtolower($project->title.' '.$project->description);
        foreach ($data['evidence'] as $evidence) {
            if (! str_contains($source, mb_strtolower($evidence['proposal_quote']))) {
                throw new \RuntimeException('Proposal evidence was not found in the student text.');
            }
        }
        $covered = collect($data['evidence'])->pluck('skill_id');
        $data['covered_skills'] = $skills->whereIn('id', $covered)->map->only(['id', 'name'])->values()->all();
        $data['missing_skills'] = $skills->whereNotIn('id', $covered)->map->only(['id', 'name'])->values()->all();
        $data['recommendation'] = count($data['missing_skills']) ? 'needs_changes' : 'ready_for_instructor_review';
        DB::transaction(function () use ($data) {
            $current = Project::lockForUpdate()->findOrFail($this->projectId);
            if ($current->proposal_revision !== $this->revision || $current->ai_review_status !== 'queued') {
                return;
            }
            $current->forceFill(['ai_review_status' => 'completed', 'ai_review' => $data])->save();
            $current->enrollment->user->notify(new LearningUpdate('Project idea suggestions ready', 'Read the skill coverage and suggested next steps for '.$current->title.'.'));
        });
    }

    public function failed(?\Throwable $error): void
    {
        Project::whereKey($this->projectId)->where('proposal_revision', $this->revision)->where('ai_review_status', 'queued')->update(['ai_review_status' => 'failed']);
    }
}
