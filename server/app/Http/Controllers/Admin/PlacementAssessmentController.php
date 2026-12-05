<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateQuizJob;
use App\Models\Path;
use App\Models\QuizGenerationRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PlacementAssessmentController extends Controller
{
    public function paths(): array
    {
        return [
            'ai_configured' => filled(config('ai.token')),
            'paths' => Path::query()->orderBy('title')->orderBy('id')->get(['id', 'title', 'is_active']),
        ];
    }

    public function show(Path $path): array
    {
        $generation = $this->latestRequest($path);
        $skills = $path->placementSkills()->get(['skills.id', 'skills.name']);
        $covered = $skills->pluck('id')->intersect($path->publishedPlacementSkillIds())->flip();

        return [
            'skills' => $skills->map(fn ($skill) => [
                ...$skill->only(['id', 'name']), 'has_published_questions' => $covered->has($skill->id),
            ]),
            'published_skill_count' => $covered->count(),
            'generation' => $generation,
            'has_generated_draft' => $generation?->quiz_id && $path->quizzes()->whereKey($generation->quiz_id)->where('status', 'draft')->exists(),
        ];
    }

    public function generate(Request $request, Path $path)
    {
        abort_unless(filled(config('ai.token')), 503, 'AI service is not configured.');
        $generation = DB::transaction(function () use ($request, $path) {
            $path = Path::query()->lockForUpdate()->findOrFail($path->id);
            abort_unless($path->placementSkills()->exists(), 409, 'Assign a required skill to the path before generating a placement draft.');
            $latest = $this->latestRequest($path);
            if ($latest && (in_array($latest->status, ['queued', 'running'], true)
                || ($latest->status === 'completed' && $path->quizzes()->whereKey($latest->quiz_id)->where('status', 'draft')->exists()))) {
                return $latest;
            }

            $generation = $latest?->status === 'failed' ? $latest : new QuizGenerationRequest([
                'id' => (string) Str::orderedUuid(), 'path_id' => $path->id,
            ]);
            $generation->fill(['user_id' => $request->user()->id, 'status' => 'queued', 'error' => null])->save();
            GenerateQuizJob::dispatch(null, $generation->user_id, $generation->id, $path->id)->afterCommit();

            return $generation;
        });

        return response()->json($generation->only(['id', 'status', 'quiz_id', 'error']), 202);
    }

    private function latestRequest(Path $path): ?QuizGenerationRequest
    {
        return QuizGenerationRequest::where('path_id', $path->id)->latest('created_at')->latest('id')
            ->first(['id', 'status', 'quiz_id', 'error']);
    }
}
