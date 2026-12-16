<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateQuizJob;
use App\Models\Quiz;
use App\Models\QuizGenerationRequest;
use App\Models\Skill;
use App\Services\Learning\AssessableSkill;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GenerateQuizController extends Controller
{
    public function requests(Request $request)
    {
        $requests = QuizGenerationRequest::where('user_id', $request->user()->id)->whereNotNull('skill_id')->latest('updated_at');
        if ($request->user()->role !== 'admin') {
            $requests->limit(20);
        }

        return $requests->get(['id', 'skill_id', 'status', 'quiz_id', 'error', 'updated_at']);
    }

    public function skills()
    {
        $assessmentId = fn (string $status) => Quiz::select('id')->whereColumn('quizzes.skill_id', 'skills.id')
            ->where('status', $status)->latest('id')->limit(1);

        $skills = Skill::select('id', 'name', 'slug', 'parent_id', 'catalog_key', 'icon_url')
            ->addSelect(['draft_id' => $assessmentId('draft'), 'published_id' => $assessmentId('published')])
            ->whereDoesntHave('children')
            ->with(['parent:id,name', 'quizSourceLessons:id,skill_id,transcript'])
            ->withCount(['lessons', 'lessons as ready_lessons_count' => fn ($query) => $query->readyForQuizGeneration()])
            ->orderBy('name')->orderBy('id')->get();

        return [
            'ai_configured' => filled(config('ai.token')),
            'skills' => $skills->map(fn (Skill $skill) => $skill->only([
                'id', 'name', 'slug', 'catalog_key', 'icon_url', 'draft_id', 'published_id', 'lessons_count', 'ready_lessons_count',
            ]) + ['group' => $skill->parent?->name, 'has_context' => $skill->quizGenerationContext() !== null]),
        ];
    }

    public function __invoke(Request $request, Skill $skill)
    {
        AssessableSkill::assertLeaf($skill->id);
        abort_unless(config('ai.token'), 503, 'AI service is not configured.');
        if ($request->user()->role === 'instructor') {
            $skill->loadInstructorQuizSources($request->user()->id);
        }
        abort_unless($skill->quizSourceLessons->isNotEmpty(), 409, 'A published lesson with a ready transcript is required.');
        abort_unless($skill->quizGenerationContext() !== null, 409, 'The published transcript is too short. Add more lesson content before generating.');
        $generation = DB::transaction(function () use ($request, $skill) {
            $user = $request->user();
            $user->newQuery()->lockForUpdate()->findOrFail($user->id);
            $requests = QuizGenerationRequest::where('user_id', $user->id)->where('skill_id', $skill->id);
            $pending = (clone $requests)->whereIn('status', ['queued', 'running'])->latest('created_at')->first();
            if ($pending) {
                return $pending;
            }
            $existing = $requests->latest('created_at')->latest('id')->first();
            if ($existing?->status === 'completed' && Quiz::whereKey($existing->quiz_id)->where('status', 'draft')->exists()) {
                return $existing;
            }
            $generation = $existing?->status === 'failed' ? $existing
                : new QuizGenerationRequest(['id' => (string) Str::orderedUuid(), 'user_id' => $user->id, 'skill_id' => $skill->id]);
            $generation->fill(['status' => 'queued', 'error' => null])->save();
            GenerateQuizJob::dispatch($skill->id, $user->id, $generation->id)->afterCommit();

            return $generation;
        });

        return response()->json(['request_id' => $generation->id, 'status' => $generation->status,
            'message' => $generation->status === 'completed' ? 'A draft already exists for this request. Review it before publishing.' : 'Generation queued. You can return later to check its result.'], 202);
    }
}
