<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateQuizJob;
use App\Models\Path;
use App\Models\QuizGenerationRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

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
        $skills = $path->placementSkills()->with('parent:id,name')
            ->get(['skills.id', 'skills.name', 'skills.slug', 'skills.parent_id', 'skills.catalog_key', 'skills.icon_url']);
        $covered = $skills->pluck('id')->intersect($path->publishedPlacementSkillIds())->flip();

        return [
            'skills' => $skills->map(fn ($skill) => [
                ...$skill->only(['id', 'name', 'slug', 'catalog_key', 'icon_url']),
                'group' => $skill->parent?->name, 'has_published_questions' => $covered->has($skill->id),
            ]),
            'published_skill_count' => $covered->count(),
            'max_questions' => GenerateQuizJob::MAX_PLACEMENT_QUESTIONS,
            'generation' => $generation,
            'has_generated_draft' => $generation?->quiz_id && $path->quizzes()->whereKey($generation->quiz_id)->where('status', 'draft')->exists(),
        ];
    }

    public function generate(Request $request, Path $path)
    {
        abort_unless(filled(config('ai.token')), 503, 'AI service is not configured.');
        $settings = $request->validate([
            'skill_ids' => ['required_with:question_count', 'array', 'list', 'min:1', 'max:'.GenerateQuizJob::MAX_PLACEMENT_QUESTIONS],
            'skill_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            'question_count' => ['required_with:skill_ids', 'integer', 'min:1', 'max:'.GenerateQuizJob::MAX_PLACEMENT_QUESTIONS],
        ]);
        $skillIds = isset($settings['skill_ids']) ? array_map('intval', $settings['skill_ids']) : null;
        $count = isset($settings['question_count']) ? (int) $settings['question_count'] : null;
        if ($skillIds !== null && $count < count($skillIds)) {
            throw ValidationException::withMessages(['question_count' => 'Choose at least one question per selected skill.']);
        }
        $generation = DB::transaction(function () use ($request, $path, $skillIds, $count) {
            $path = Path::query()->lockForUpdate()->findOrFail($path->id);
            $eligible = $path->placementSkills()->pluck('skills.id');
            abort_if($eligible->isEmpty(), 409, 'Assign a required skill to the path before generating a placement draft.');
            if ($skillIds !== null && collect($skillIds)->diff($eligible)->isNotEmpty()) {
                throw ValidationException::withMessages(['skill_ids' => 'Select required skills that belong to this learning path.']);
            }
            $latest = $this->latestRequest($path);
            if ($latest && (in_array($latest->status, ['queued', 'running'], true)
                || ($latest->status === 'completed' && $path->quizzes()->whereKey($latest->quiz_id)->where('status', 'draft')->exists()))) {
                return $latest;
            }

            $generation = $latest?->status === 'failed' ? $latest : new QuizGenerationRequest([
                'id' => (string) Str::orderedUuid(), 'path_id' => $path->id,
            ]);
            $generation->fill(['user_id' => $request->user()->id, 'status' => 'queued', 'error' => null])->save();
            GenerateQuizJob::dispatch(null, $generation->user_id, $generation->id, $path->id, $skillIds, $count)->afterCommit();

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
