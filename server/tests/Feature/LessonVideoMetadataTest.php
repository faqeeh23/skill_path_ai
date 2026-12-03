<?php

namespace Tests\Feature;

use App\Models\Skill;
use App\Models\User;
use Cloudinary\Cloudinary;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestInterface;
use Tests\TestCase;

class LessonVideoMetadataTest extends TestCase
{
    use RefreshDatabase;

    public function test_lesson_video_verification_requests_duration_and_can_be_retried(): void
    {
        config(['services.cloudinary.url' => 'cloudinary://123:test-secret@skillpath-test', 'ai.token' => null]);
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $instructor = User::factory()->create(['role' => 'instructor']);
        $skill = Skill::create(['name' => 'Video metadata', 'slug' => 'video-metadata']);
        $publicId = $this->postJson('/api/media/videos/signature')->assertOk()->json('public_id');

        $attempt = 0;
        $client = $this->createMock(ClientInterface::class);
        $client->expects($this->exactly(3))->method('sendRequest')
            ->willReturnCallback(function (RequestInterface $request) use ($publicId, &$attempt): Response {
                $this->assertSame('GET', $request->getMethod());
                $this->assertStringEndsWith('/resources/video/authenticated/'.$publicId, rawurldecode($request->getUri()->getPath()));
                parse_str($request->getUri()->getQuery(), $query);
                $this->assertTrue(filter_var($query['media_metadata'] ?? false, FILTER_VALIDATE_BOOLEAN));

                $video = ['public_id' => $publicId, 'format' => 'mp4', 'bytes' => 250000];
                if (++$attempt > 1) {
                    $video['duration'] = 60.5;
                }

                return new Response(200, ['Content-Type' => 'application/json'], json_encode($video, JSON_THROW_ON_ERROR));
            });

        Cloudinary::setDefaultHttpClient($client);
        try {
            $verifyUrl = '/api/media/videos/verify';
            $this->postJson($verifyUrl, ['public_id' => $publicId])
                ->assertUnprocessable()
                ->assertJsonValidationErrors('video_public_id');
            $this->postJson($verifyUrl, ['public_id' => $publicId])
                ->assertOk()
                ->assertJsonPath('video.duration_seconds', 61);
            $this->postJson('/api/admin/lessons', [
                'title' => 'Upload duration',
                'skill_id' => $skill->id,
                'instructor_id' => $instructor->id,
                'video_public_id' => $publicId,
                'duration_seconds' => 10,
                'status' => 'draft',
            ])->assertCreated()->assertJsonPath('duration_seconds', 61);
            $this->assertDatabaseHas('lessons', ['video_public_id' => $publicId, 'duration_seconds' => 61]);
        } finally {
            Cloudinary::setDefaultHttpClient(null);
        }
    }
}
