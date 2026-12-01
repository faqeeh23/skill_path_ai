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

        if ($video['public_id'] !== $publicId || $video['bytes'] <= 0 || $video['bytes'] > self::MAX_SIZE) {
            throw ValidationException::withMessages([
                'video_public_id' => 'The uploaded video is invalid or exceeds the maximum size.',
            ]);
        }

        if (! in_array(
            strtolower($video['format']),
            self::ALLOWED_FORMATS,
            true
        )) {
            throw ValidationException::withMessages([
                'video_public_id' => 'Unsupported video format.',
            ]);
        }

        if (! is_numeric($video['duration']) || $video['duration'] <= 0 || $video['duration'] > 2147483647) {
            throw ValidationException::withMessages([
                'video_public_id' => 'Invalid video duration.',
            ]);
        }

        return [
            'video_public_id' => $video['public_id'],
            'duration_seconds' => (int) ceil($video['duration']),
            'format' => $video['format'],
            'bytes' => $video['bytes'],
        ];
    }
}
