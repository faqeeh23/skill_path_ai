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
        abort_unless(is_array($result) && is_string($result['answer'] ?? null) && filled($result['answer'])
            && in_array($result['status'] ?? '', ['answered', 'insufficient_context'], true), 502, 'Invalid AI response.');
        abort_unless(($result['lesson_id'] ?? null) === $payload['lesson_id']
            && ($result['content_version'] ?? null) === $payload['content_version'], 502, 'AI content version mismatch.');
        $sources = $result['sources'] ?? null;
        abort_unless(is_array($sources) && array_is_list($sources)
            && (($result['status'] === 'answered') === ($sources !== [])), 502, 'Invalid AI citations.');
        foreach ($sources as $source) {
            abort_unless(is_array($source) && ($source['lesson_id'] ?? null) === $payload['lesson_id']
                && ($source['content_version'] ?? null) === $payload['content_version']
                && is_string($source['source_id'] ?? null) && filled($source['source_id'])
                && is_numeric($source['start'] ?? null) && is_numeric($source['end'] ?? null)
                && is_finite((float) $source['end']) && $source['start'] >= 0 && $source['end'] > $source['start'],
                502, 'Invalid citation scope.');
        }

        return $result;
    }
}
