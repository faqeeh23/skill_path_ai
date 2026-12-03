<?php

namespace App\Services;

use Cloudinary\Api\Exception\NotFound;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;

class VideoVerificationService
{
    private const MAX_SIZE = 100_000_000;

    private const ALLOWED_FORMATS = [
        'mp4',
        'webm',
        'mov',
    ];

    public function __construct(
        private readonly CloudinaryService $cloudinaryService
    ) {}

    public function verify(string $publicId, int $userId): array
    {
        $upload = Cache::get('video_upload:'.$publicId);

        if (
            ! $upload ||
            $upload['user_id'] !== $userId ||
            $upload['status'] !== 'pending'
        ) {
            throw ValidationException::withMessages([
                'video_public_id' => 'Invalid or expired video upload.',
            ]);
        }

        try {
            $video = $this->cloudinaryService->getVideoDetails($publicId);
        } catch (NotFound) {
            throw ValidationException::withMessages([
                'video_public_id' => 'The uploaded video was not found in Cloudinary.',
            ]);
        }

        $bytes = $video['bytes'] ?? null;
        if (($video['public_id'] ?? null) !== $publicId || ! is_numeric($bytes) || $bytes <= 0 || $bytes > self::MAX_SIZE) {
            throw ValidationException::withMessages([
                'video_public_id' => 'The uploaded video is invalid or exceeds the maximum size.',
            ]);
        }

        $format = $video['format'] ?? null;
        if (! is_string($format) || ! in_array(strtolower($format), self::ALLOWED_FORMATS, true)) {
            throw ValidationException::withMessages([
                'video_public_id' => 'Unsupported video format.',
            ]);
        }

        $duration = $video['duration'] ?? null;
        if ($duration === null) {
            throw ValidationException::withMessages([
                'video_public_id' => 'Cloudinary has not returned the video duration yet. Try again in a moment.',
            ]);
        }

        if (! is_numeric($duration) || ! is_finite((float) $duration) || $duration <= 0 || $duration > 2147483647) {
            throw ValidationException::withMessages([
                'video_public_id' => 'Invalid video duration.',
            ]);
        }

        return [
            'video_public_id' => $publicId,
            'duration_seconds' => (int) ceil((float) $duration),
            'format' => $format,
            'bytes' => $bytes,
        ];
    }
}
