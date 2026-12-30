<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\TutorMessage;
use App\Services\AI\AIServiceClient;
use App\Services\Billing\EntitlementService;
use App\Services\Billing\UsageLimitService;
use App\Services\Learning\LessonAccess;
use Illuminate\Http\Client\HttpClientException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class TutorController extends Controller
{
    public function index(Request $request, Lesson $lesson, LessonAccess $access): array
    {
        $access->item($request->user(), $lesson);
        $messages = TutorMessage::where('user_id', $request->user()->id)->where('lesson_id', $lesson->id)
            ->latest('id')->limit(50)->get()->reverse()->values();

        return ['messages' => $messages];
    }

    public function store(Request $request, Lesson $lesson, LessonAccess $access, AIServiceClient $ai)
    {
        $data = $request->validate(['question' => 'required|string|max:2000']);
        $access->item($request->user(), $lesson);
        app(EntitlementService::class)->ensureLesson($request->user(), $lesson);
        abort_unless($lesson->content_version, 409, 'This lesson has not been indexed yet.');
        $user = $request->user();
        $lock = Cache::lock('tutor-user:'.$user->id, config('ai.timeout') + 15);
        abort_unless($lock->get(), 429, 'A tutor request is already in progress.');
        $reservation = null;
        $success = false;
        try {
            $usage = app(UsageLimitService::class);
            $reservation = $usage->reserve($user);
            $history = $this->currentExchanges($user->id, $lesson);
            try {
                $result = $ai->answer(['question' => trim($data['question']), 'lesson_id' => $lesson->id,
                    'content_version' => (int) $lesson->content_version, 'lesson_title' => $lesson->title,
                    'skill_name' => $lesson->skill->name, 'history' => $history]);
            } catch (HttpClientException $error) {
                Log::warning('Tutor upstream unavailable', ['lesson_id' => $lesson->id, 'exception' => $error::class]);
                abort(503, 'The tutor is temporarily unavailable. Please try again.');
            }
            DB::transaction(function () use ($user, $lesson, $data, $result, $usage, $reservation) {
                $usage->assertActive($user, $reservation);
                $current = Lesson::lockForUpdate()->findOrFail($lesson->id);
                abort_unless($current->content_version === $lesson->content_version && $current->status === 'published', 409, 'Lesson content changed. Please retry.');
                TutorMessage::create(['user_id' => $user->id, 'lesson_id' => $lesson->id, 'role' => 'user', 'content' => trim($data['question'])]);
                TutorMessage::create(['user_id' => $user->id, 'lesson_id' => $lesson->id, 'role' => 'assistant', 'content' => $result['answer'], 'sources' => $result['sources'] ?? []]);
                $usage->finish($reservation, true);
            });

            $success = true;

            return response()->json($result, 201);
        } finally {
            if ($reservation && ! $success) {
                app(UsageLimitService::class)->finish($reservation, false);
            }
            $lock->release();
        }
    }

    private function currentExchanges(int $userId, Lesson $lesson): array
    {
        // History stays readable across replacements. Only a cited reply can
        // tie the preceding question to the video currently being taught.
        $messages = TutorMessage::where('user_id', $userId)->where('lesson_id', $lesson->id)
            ->latest('id')->limit(6)->get(['role', 'content', 'sources'])->reverse()->values();
        $history = [];
        foreach ($messages as $index => $reply) {
            $question = $messages->get($index - 1);
            if ($question?->role !== 'user' || $reply->role !== 'assistant' || ! $reply->sources) {
                continue;
            }
            if (! collect($reply->sources)->every(fn ($source) => ($source['lesson_id'] ?? null) === $lesson->id
                && ($source['content_version'] ?? null) === $lesson->content_version)) {
                continue;
            }
            foreach ([$question, $reply] as $message) {
                $history[] = ['role' => $message->role, 'content' => mb_substr($message->content, 0, 2000)];
            }
        }

        return $history;
    }
}
