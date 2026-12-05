<?php

namespace App\Jobs;

use App\Models\Path;
use App\Models\Quiz;
use App\Models\QuizGenerationRequest;
use App\Models\Skill;
use App\Models\User;
use App\Notifications\LearningUpdate;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\WithoutOverlapping;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

class GenerateQuizJob implements ShouldQueue
{
    use Queueable;

    public int $timeout = 310;

    public int $tries = 3;

    public ?int $pathId = null;

    public function __construct(public ?int $skillId, public int $creatorId, public string $generationKey, ?int $pathId = null)
    {
        $this->pathId = $pathId;
        $this->onConnection('ai')->onQueue('quiz-generation');
    }

    public function backoff(): array
    {
        return [30, 90, 180];
    }

    public function middleware(): array
    {
        return [(new WithoutOverlapping('quiz-generation:'.$this->generationKey))->releaseAfter(30)->expireAfter(340)];
    }

    public function handle(): void
    {
        $existing = Quiz::where('generation_key', $this->generationKey)->first();
        if ($existing) {
            QuizGenerationRequest::whereKey($this->generationKey)->update(['status' => 'completed', 'quiz_id' => $existing->id, 'error' => null]);

            return;
        }
        QuizGenerationRequest::whereKey($this->generationKey)->update(['status' => 'running', 'error' => null]);
        $client = Http::baseUrl(config('ai.url'))->withToken(config('ai.token'))->acceptJson()->connectTimeout(5)->timeout(300);
        $sourceLessonId = null;
        if ($this->pathId !== null) {
            $path = Path::findOrFail($this->pathId);
            $skills = $this->placementContext($path);
            $skillIds = array_column($skills, 'skill_id');
            $data = $client->post('/internal/v1/quizzes/generate-placement', ['path_title' => $path->title, 'skills' => $skills])->throw()->json();
        } else {
            $skill = Skill::findOrFail($this->skillId);
            $context = $skill->quizGenerationContext();
            if ($context === null || ! config('ai.token')) {
                throw new \RuntimeException('Quiz generation needs configured AI and published lesson context.');
            }
            $sourceLessonId = $skill->quizSourceLessons->first()->id;
            $skillIds = [$skill->id];
            $data = $client->post('/internal/v1/quizzes/generate', ['skill_id' => $skill->id, 'skill_name' => $skill->name, 'lesson_context' => $context])->throw()->json();
        }
        $data = Validator::make($data, ['title' => 'required|string|max:255', 'questions' => 'required|array|min:1|max:10',
            'questions.*.skill_id' => 'required|integer|in:'.implode(',', $skillIds), 'questions.*.text' => 'required|string|max:4000',
            'questions.*.explanation' => 'required|string|max:4000', 'questions.*.points' => 'required|integer|between:1,10',
            'questions.*.options' => 'required|array|min:3|max:4', 'questions.*.options.*.text' => 'required|string|max:2000', 'questions.*.options.*.is_correct' => 'required|boolean'])->validate();
        foreach ($data['questions'] as $question) {
            if (collect($question['options'])->where('is_correct', true)->count() !== 1) {
                throw new \RuntimeException('Invalid quiz answer key.');
            }
        }
        $covered = collect($data['questions'])->pluck('skill_id')->map(fn ($id) => (int) $id)->unique();
        if ($this->pathId !== null && ($covered->count() !== count($skillIds) || collect($data['questions'])->countBy('skill_id')->contains(fn ($count) => $count !== 2))) {
            throw new \RuntimeException('The placement draft does not cover its selected skills.');
        }
        DB::transaction(function () use ($data, $sourceLessonId, $covered) {
            if (Quiz::where('generation_key', $this->generationKey)->exists()) {
                return;
            }
            if ($this->pathId !== null) {
                $path = Path::lockForUpdate()->findOrFail($this->pathId);
                if ($covered->diff($path->placementSkills()->pluck('skills.id'))->isNotEmpty()) {
                    throw new \RuntimeException('The placement curriculum changed during generation.');
                }
            }
            $quiz = new Quiz(['skill_id' => $this->skillId, 'path_id' => $this->pathId, 'title' => $data['title'], 'source' => 'ai', 'status' => 'draft',
                'created_by' => $this->creatorId, 'source_lesson_id' => $sourceLessonId]);
            $quiz->generation_key = $this->generationKey;
            $quiz->save();
            QuizGenerationRequest::whereKey($this->generationKey)->update(['status' => 'completed', 'quiz_id' => $quiz->id, 'error' => null]);
            $creator = User::findOrFail($this->creatorId);
            $actionUrl = $this->pathId !== null
                ? '/admin/placement-assessments?path='.$this->pathId.'&edit='.$quiz->id
                : ($creator->role === 'instructor' ? '/instructor/quizzes?edit='.$quiz->id : '/admin/assessments?view=library&edit='.$quiz->id);
            $creator->notify(new LearningUpdate('Assessment draft ready', $data['title'].' is ready for your review.', $actionUrl));
            foreach ($data['questions'] as $position => $item) {
                $question = $quiz->questions()->create(['skill_id' => $item['skill_id'], 'text' => $item['text'], 'explanation' => $item['explanation'], 'points' => $item['points'], 'position' => $position]);
                foreach ($item['options'] as $index => $option) {
                    $question->options()->create([...$option, 'position' => $index]);
                }
            }
        });
    }

    private function placementContext(Path $path): array
    {
        $required = $path->placementSkills()->get();
        $skills = $required->whereNotIn('id', $path->publishedPlacementSkillIds())->values();
        $skills = ($skills->isEmpty() ? $required : $skills)->take(3);
        $skills->load('quizSourceLessons:id,skill_id,transcript');
        if ($skills->isEmpty() || ! config('ai.token')) {
            throw new \RuntimeException('Placement generation requires configured AI and required path skills.');
        }

        return $skills->map(fn (Skill $skill) => [
            'skill_id' => $skill->id,
            'skill_name' => $skill->name,
            'stage' => $skill->pivot->stage,
            'lesson_context' => mb_substr($skill->quizGenerationContext() ?? '', 0, 1500),
        ])->values()->all();
    }

    public function failed(?\Throwable $error): void
    {
        $request = QuizGenerationRequest::find($this->generationKey);
        if (! $request || $request->status === 'completed') {
            return;
        }
        $request->update(['status' => 'failed', 'error' => $this->pathId === null
            ? 'The draft could not be generated. Verify published lesson context and retry this request.'
            : 'The placement draft could not be generated. Retry or write questions manually.']);
        $creator = User::find($this->creatorId);
        $actionUrl = $this->pathId !== null ? '/admin/placement-assessments?path='.$this->pathId
            : ($creator?->role === 'instructor' ? '/instructor/quizzes' : '/admin/assessments');
        $creator?->notify(new LearningUpdate('Assessment generation failed', $request->error, $actionUrl));
    }
}
