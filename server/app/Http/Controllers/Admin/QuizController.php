<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Path;
use App\Models\Quiz;
use App\Services\Learning\AssessableSkill;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class QuizController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:draft,published,archived'],
            'path_id' => ['nullable', 'integer', 'min:1'],
        ]);

        return Quiz::with('skill:id,name', 'path:id,title')->withCount('questions', 'submissions')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('title', 'like', "%{$search}%"))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['path_id'] ?? null, fn ($query, $pathId) => $query->where('path_id', $pathId))
            ->orderBy('title')->orderBy('id')->paginate(20);
    }

    public function show(Quiz $quiz)
    {
        return $quiz->load('questions.options', 'skill:id,name', 'path:id,title', 'sourceLesson:id,title')
            ->loadCount(['submissions', 'submissions as completed_count' => fn ($query) => $query->whereNotNull('submitted_at')]);
    }

    public function submissions(Quiz $quiz, Request $request)
    {
        $filters = $request->validate(['search' => ['nullable', 'string', 'max:100']]);
        $possiblePoints = $quiz->questions()->sum('points');

        return $quiz->submissions()->with('enrollment:id,user_id,path_id', 'enrollment.user:id,name')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->whereHas('enrollment.user', fn ($user) => $user->where('name', 'like', "%{$search}%")))
            ->with(['answers' => fn ($answers) => $answers
                ->join('quiz_questions', 'quiz_questions.id', '=', 'quiz_answers.question_id')
                ->join('question_options', 'question_options.id', '=', 'quiz_answers.option_id')
                ->where('question_options.is_correct', true)->where('quiz_questions.quiz_id', $quiz->id)
                ->select('quiz_answers.submission_id', 'quiz_questions.points')])
            ->latest('started_at')->orderByDesc('id')->paginate(20)
            ->through(function ($submission) use ($possiblePoints) {
                // A personalized placement can omit questions for previously measured skills.
                $score = $submission->score_result['score'] ?? null;
                if ($score === null && $possiblePoints > 0) {
                    $score = $submission->answers->sum('points') / $possiblePoints;
                }
                $submission->score_percent = $submission->submitted_at && $score !== null
                    ? round(100 * $score, 1) : null;
                $submission->unsetRelation('answers');

                return $submission;
            });
    }

    public function store(Request $request)
    {
        return response()->json($this->save($request, new Quiz), 201);
    }

    public function update(Request $request, Quiz $quiz)
    {
        abort_unless($request->user()->role === 'admin' || $quiz->created_by === $request->user()->id, 404);

        return $this->save($request, $quiz);
    }

    private function save(Request $request, Quiz $quiz): Quiz
    {
        $status = $request->validate(['status' => ['required', 'in:draft,published,archived']])['status'];
        if ($quiz->exists && $status === 'archived') {
            $quiz->getConnection()->transaction(function () use ($quiz, $request) {
                $record = Quiz::query()->lockForUpdate()->findOrFail($quiz->id);
                if ($record->source === 'ai' && ! $record->reviewed_by) {
                    $record->forceFill(['reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);
                }
                $record->status = 'archived';
                $record->saveOrFail();
            });

            return $this->show($quiz->refresh());
        }
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'path_id' => ['required_without:skill_id', 'nullable', 'prohibits:skill_id', 'integer', 'exists:paths,id'],
            'skill_id' => ['required_without:path_id', 'nullable', 'integer', 'exists:skills,id'],
            'source_lesson_id' => ['nullable', 'integer', Rule::exists('lessons', 'id')
                ->when($request->user()->role === 'instructor', fn ($rule) => $rule->where('instructor_id', $request->user()->id))],
            'passing_score' => ['required', 'integer', 'between:0,100'],
            'time_limit_minutes' => ['nullable', 'integer', 'between:1,1440'],
            'max_attempts' => ['nullable', 'integer', 'between:1,100'],
            'status' => ['required', 'in:draft,published'],
            'questions' => ['present', 'required_if:status,published', 'array', 'list', 'max:100'],
            'questions.*' => ['required', 'array:skill_id,text,explanation,points,options'],
            'questions.*.skill_id' => ['required', 'integer', 'exists:skills,id'],
            'questions.*.text' => ['required', 'string', 'max:4000'],
            'questions.*.explanation' => ['nullable', 'string', 'max:4000'],
            'questions.*.points' => ['required', 'integer', 'between:1,1000'],
            'questions.*.options' => ['required', 'array', 'list', 'min:2', 'max:10'],
            'questions.*.options.*' => ['required', 'array:text,is_correct'],
            'questions.*.options.*.text' => ['required', 'string', 'max:2000'],
            'questions.*.options.*.is_correct' => ['required', 'boolean'],
        ]);
        foreach ($data['questions'] as $index => $question) {
            if (collect($question['options'])->filter(fn ($option) => (bool) $option['is_correct'])->count() !== 1) {
                throw ValidationException::withMessages(["questions.$index.options" => 'Each question needs exactly one correct option.']);
            }
        }
        AssessableSkill::assertLeaves(array_column($data['questions'], 'skill_id'), 'questions');
        if (! empty($data['skill_id'])) {
            AssessableSkill::assertLeaf((int) $data['skill_id']);
        }
        $questions = $data['questions'];
        unset($data['questions']);

        $record = $quiz->getConnection()->transaction(function () use ($quiz, $data, $questions, $request) {
            $path = isset($data['path_id']) ? Path::query()->lockForUpdate()->findOrFail($data['path_id']) : null;
            $allowed = $path ? $path->placementSkills()->pluck('skills.id')->map(fn ($id) => (int) $id)->all() : [(int) $data['skill_id']];
            foreach ($questions as $index => $question) {
                if (! in_array((int) $question['skill_id'], $allowed, true)) {
                    throw ValidationException::withMessages(["questions.$index.skill_id" => $path
                        ? 'Placement questions must use required skills from this path.'
                        : 'Question skills must belong to the assessment target.']);
                }
            }
            $record = $quiz->exists ? Quiz::query()->lockForUpdate()->findOrFail($quiz->id) : $quiz;
            if ($record->exists && ($record->status !== 'draft' || $record->submissions()->exists())) {
                abort(409, 'Published assessments and assessments with attempts are protected. Create a new assessment to change the questions.');
            }
            if (! $record->exists) {
                $record->fill(['created_by' => $request->user()->id, 'source' => 'manual']);
            }
            if ($record->source === 'ai' && $data['status'] === 'published') {
                $record->fill(['reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);
            }
            $record->fill($data + ['path_id' => null, 'skill_id' => null, 'source_lesson_id' => null])->saveOrFail();
            $record->questions()->delete();
            foreach ($questions as $position => $question) {
                $options = $question['options'];
                unset($question['options']);
                $item = $record->questions()->create($question + ['position' => $position + 1]);
                foreach ($options as $index => $option) {
                    $item->options()->create($option + ['position' => $index + 1]);
                }
            }

            return $record;
        }, 3);

        return $this->show($record);
    }
}
