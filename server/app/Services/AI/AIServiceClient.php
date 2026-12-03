<?php

namespace App\Services\AI;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AIServiceClient
{
    public function answer(array $payload): array
    {
        abort_unless(config('ai.token'), 503, 'The AI service is not configured.');
        $response = Http::baseUrl(rtrim(config('ai.url'), '/'))
            ->withToken(config('ai.token'))->acceptJson()
            ->withHeaders(['X-Request-ID' => (string) Str::uuid()])
            ->connectTimeout(5)->timeout(config('ai.timeout'))
            ->post('/internal/v1/tutor/answer', $payload);
        $response->throw();
        $result = $response->json();
        abort_unless(is_array($result) && is_string($result['answer'] ?? null)
            && in_array($result['status'] ?? '', ['answered', 'insufficient_context'], true), 502, 'Invalid AI response.');
        abort_unless(($result['lesson_id'] ?? null) === $payload['lesson_id']
            && ($result['content_version'] ?? null) === $payload['content_version'], 502, 'AI content version mismatch.');
        foreach ($result['sources'] ?? [] as $source) {
            abort_unless(($source['lesson_id'] ?? null) === $payload['lesson_id']
                && ($source['content_version'] ?? null) === $payload['content_version'], 502, 'Invalid citation scope.');
        }

        return $result;
    }
}
