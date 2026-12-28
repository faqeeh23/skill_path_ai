<?php

namespace App\Http\Requests;

use App\Models\Lesson;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveLessonRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if ($this->user()->role === 'instructor') {
            $this->merge(['instructor_id' => $this->user()->id]);
        }
    }

    public function authorize(): bool
    {
        $lesson = $this->route('lesson');
        if ($lesson) {
            abort_unless($this->user()->can('update', $lesson), 404);
        } elseif (! $this->user()->can('create', Lesson::class)) {
            return false;
        }

        return $this->input('status') !== 'published' || $this->user()->can('publish', Lesson::class);
    }

    public function rules(): array
    {
        $lesson = $this->route('lesson') ?? new Lesson;
        $media = ['nullable', 'url:https', 'max:255', 'regex:~^https://res\.cloudinary\.com/[^/]+/%s/upload/~i'];
        $thumbnail = $media;
        $thumbnail[3] = sprintf($media[3], 'image');

        return [
            'review_version' => ['sometimes', 'string', 'size:64'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:15000'],
            'skill_id' => ['required', 'integer', 'exists:skills,id'],
            'instructor_id' => ['required', 'integer', Rule::exists('users', 'id')->where('role', 'instructor')],
            'difficulty_level' => ['nullable', 'in:beginner,intermediate,advanced'],
            'status' => ['required', 'in:draft,published,archived'],
            'video_public_id' => ['nullable', 'string', 'max:255', Rule::unique('lessons', 'video_public_id')->ignore($lesson->id)],
            'video_url' => ['bail', 'nullable', 'url:https', 'max:255', function (string $attribute, string $value, Closure $fail) use ($lesson): void {
                if ($value !== $lesson->video_url && ! preg_match('~^https://res\.cloudinary\.com/[^/]+/video/upload/~i', $value)) {
                    $fail('Use the uploader to attach a video, or enter a public Cloudinary video URL.');
                }
            }],
            'thumbnail_url' => $thumbnail,
            'duration_seconds' => ['nullable', 'integer', 'min:1', 'max:2147483647'],
            'transcript' => ['nullable', 'string', 'max:200000'],
            'summary' => ['nullable', 'string', 'max:10000'],
        ];
    }
}
