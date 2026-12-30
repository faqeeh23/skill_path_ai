<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveLessonRequest;
use App\Models\Lesson;
use App\Services\Learning\LessonEditor;
use Illuminate\Database\ForeignKeyConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class LessonController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:draft,published,archived,pending,rejected'],
            'instructor_id' => ['nullable', 'integer'],
            'skill_id' => ['nullable', 'integer'],
        ]);

        return Lesson::select('id', 'title', 'skill_id', 'instructor_id', 'difficulty_level', 'processing_status', 'processing_stage', 'status', 'review_submitted_at')
            ->selectRaw('review_feedback IS NOT NULL AS changes_requested')
            ->with('skill:id,name,icon_url', 'instructor:id,name')
            ->withCount('pathItems', 'guidedPaths', 'generatedQuizzes')->withExists('tutorMessages')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('title', 'like', "%{$search}%"))
            ->when($filters['status'] ?? null, fn ($query, $status) => match ($status) {
                'pending' => $query->where('status', 'draft')->whereNotNull('review_submitted_at'),
                'rejected' => $query->where('status', 'draft')->whereNotNull('review_feedback'),
                default => $query->where('status', $status),
            })
            ->when($filters['instructor_id'] ?? null, fn ($query, $id) => $query->where('instructor_id', $id))
            ->when($filters['skill_id'] ?? null, fn ($query, $id) => $query->where('skill_id', $id))
            ->orderBy('title')->orderBy('id')->paginate(20);
    }

    public function show(Lesson $lesson)
    {
        return $lesson->loadEditorDetails();
    }

    public function store(SaveLessonRequest $request, LessonEditor $editor)
    {
        $lesson = $editor->save($request->user(), new Lesson, $request->validated());

        return response()->json($lesson->loadEditorDetails(), 201);
    }

    public function update(SaveLessonRequest $request, Lesson $lesson, LessonEditor $editor)
    {
        return $editor->save($request->user(), $lesson, $request->validated())->loadEditorDetails();
    }

    public function archive(Lesson $lesson)
    {
        Gate::authorize('update', $lesson);
        $lesson->getConnection()->transaction(function () use ($lesson) {
            $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
            abort_if($current->processing_status === 'transcribing', 409, 'Stop processing before archiving this lesson.');
            $current->update(['status' => 'archived']);
        });

        return $this->show($lesson->refresh());
    }

    public function publish(Request $request, Lesson $lesson, LessonEditor $editor)
    {
        $data = $request->validate(['review_version' => ['sometimes', 'string', 'size:64']]);

        return $editor->publish($request->user(), $lesson, $data['review_version'] ?? null)->loadEditorDetails();
    }

    public function reject(Request $request, Lesson $lesson, LessonEditor $editor)
    {
        $data = $request->validate([
            'review_version' => ['required', 'string', 'size:64'],
            'feedback' => ['required', 'string', 'max:6000'],
        ]);

        return $editor->reject($request->user(), $lesson, $data['review_version'], $data['feedback'])->loadEditorDetails();
    }

    public function destroy(Lesson $lesson)
    {
        Gate::authorize('delete', $lesson);
        $linkedMessage = 'This lesson is linked to learner assignments, tutor history, a path, or an assessment. Archive it to preserve those records.';
        try {
            $lesson->getConnection()->transaction(function () use ($lesson, $linkedMessage) {
                $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
                abort_if($current->processing_status === 'transcribing', 409, 'Stop processing before deleting this lesson.');
                abort_if($current->pathItems()->exists() || $current->tutorMessages()->exists()
                    || $current->guidedPaths()->exists() || $current->generatedQuizzes()->exists(), 409, $linkedMessage);
                $current->deleteOrFail();
            });
        } catch (ForeignKeyConstraintViolationException) {
            abort(409, $linkedMessage);
        }

        return response()->noContent();
    }
}
