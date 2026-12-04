<?php

namespace App\Jobs;

use App\Models\Quiz;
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

    public function __construct(public int $skillId, public int $creatorId, public string $generationKey)
    {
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
        if (Quiz::where('generation_key', $this->generationKey)->exists()) {
            return;
        }
        $skill = Skill::findOrFail($this->skillId);
        $lessons = $skill->lessons()->readyForQuizGeneration()->orderBy('id')->limit(3)->get();
        $context = mb_substr($lessons->pluck('transcript')->implode("\n\n"), 0, 16000);
        if (mb_strlen($context) < 50 || ! config('ai.token')) {
            throw new \RuntimeException('Quiz generation needs configured AI and published lesson context.');
        }
        $data = Http::baseUrl(config('ai.url'))->withToken(config('ai.token'))->acceptJson()->connectTimeout(5)->timeout(300)
            ->post('/internal/v1/quizzes/generate', ['skill_id' => $skill->id, 'skill_name' => $skill->name, 'lesson_context' => $context])->throw()->json();
        $data = Validator::make($data, ['title' => 'required|string|max:255', 'questions' => 'required|array|min:1|max:10',
            'questions.*.skill_id' => 'required|integer|in:'.$skill->id, 'questions.*.text' => 'required|string|max:4000',
            'questions.*.explanation' => 'required|string|max:4000', 'questions.*.points' => 'required|integer|between:1,10',
            'questions.*.options' => 'required|array|min:3|max:4', 'questions.*.options.*.text' => 'required|string|max:2000', 'questions.*.options.*.is_correct' => 'required|boolean'])->validate();
        foreach ($data['questions'] as $question) {
            if (collect($question['options'])->where('is_correct', true)->count() !== 1) {
                throw new \RuntimeException('Invalid quiz answer key.');
            }
        }
        DB::transaction(function () use ($data, $lessons) {
            if (Quiz::where('generation_key', $this->generationKey)->exists()) {
                return;
            }
            $quiz = new Quiz(['skill_id' => $this->skillId, 'title' => $data['title'], 'source' => 'ai', 'status' => 'draft',
                'created_by' => $this->creatorId, 'source_lesson_id' => $lessons->first()->id]);
            $quiz->generation_key = $this->generationKey;
            $quiz->save();
            $creator = User::findOrFail($this->creatorId);
            $actionUrl = $creator->role === 'instructor' ? '/instructor/quizzes?edit='.$quiz->id : null;
            $creator->notify(new LearningUpdate('Assessment draft ready', $data['title'].' is ready for your review.', $actionUrl));
            foreach ($data['questions'] as $position => $item) {
                $question = $quiz->questions()->create(['skill_id' => $this->skillId, 'text' => $item['text'], 'explanation' => $item['explanation'], 'points' => $item['points'], 'position' => $position]);
                foreach ($item['options'] as $index => $option) {
                    $question->options()->create([...$option, 'position' => $index]);
                }
            }
        });
    }
}
