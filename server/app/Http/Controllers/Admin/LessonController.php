<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class LessonController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:draft,published,archived'],
            'instructor_id' => ['nullable', 'integer'],
            'skill_id' => ['nullable', 'integer'],
        ]);

        return Lesson::select('id', 'title', 'skill_id', 'instructor_id', 'difficulty_level', 'processing_status', 'status')
            ->with('skill:id,name,icon_url', 'instructor:id,name')->withCount('pathItems')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('title', 'like', "%{$search}%"))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['instructor_id'] ?? null, fn ($query, $id) => $query->where('instructor_id', $id))
            ->when($filters['skill_id'] ?? null, fn ($query, $id) => $query->where('skill_id', $id))
            ->orderBy('title')->orderBy('id')->paginate(20);
    }

    public function show(Lesson $lesson)
    {
        return $lesson->load('skill:id,name,icon_url', 'instructor:id,name')->loadCount('pathItems', 'guidedPaths', 'generatedQuizzes');
    }

    public function store(Request $request)
    {
        return response()->json($this->save($request, new Lesson), 201);
    }

    public function update(Request $request, Lesson $lesson)
    {
        return $this->save($request, $lesson);
    }

    private function save(Request $request, Lesson $lesson): Lesson
    {
        $media = ['nullable', 'url:https', 'max:255', 'regex:~^https://res\.cloudinary\.com/[^/]+/%s/upload/~i'];
        $video = $media;
        $video[3] = sprintf($media[3], 'video');
        $thumbnail = $media;
        $thumbnail[3] = sprintf($media[3], 'image');
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:15000'],
            'skill_id' => ['required', 'integer', 'exists:skills,id'],
            'instructor_id' => ['required', 'integer', Rule::exists('users', 'id')->where('role', 'instructor')],
            'difficulty_level' => ['nullable', 'in:beginner,intermediate,advanced'],
            'status' => ['required', 'in:draft,published,archived'],
            'video_url' => $video,
            'thumbnail_url' => $thumbnail,
            'duration_seconds' => ['nullable', 'integer', 'min:1', 'max:2147483647'],
            'transcript' => ['nullable', 'string', 'max:200000'],
            'summary' => ['nullable', 'string', 'max:10000'],
        ]);

        $record = $lesson->getConnection()->transaction(function () use ($lesson, $data) {
            $record = $lesson->exists ? Lesson::query()->lockForUpdate()->findOrFail($lesson->id) : $lesson;
            $record->fill($data);
            $processing = $record->processing_status ?? 'uploaded';
            if ($record->isDirty(['video_url', 'transcript'])) {
                $processing = filled($record->video_url) && filled($record->transcript) ? 'ready' : 'uploaded';
            }
            if ($record->status === 'published' && ($processing !== 'ready' || blank($record->video_url))) {
                throw ValidationException::withMessages(['status' => 'Publish a lesson after its video and transcript are ready.']);
            }
            $record->processing_status = $processing;
            $record->saveOrFail();

            return $record;
        });

        return $this->show($record);
    }
}
