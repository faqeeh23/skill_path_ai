<?php

namespace App\Services;

use Cloudinary\Api\ApiUtils;
use Cloudinary\Cloudinary;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

class CloudinaryService
{
    public const LESSON_VIDEO_URL = '~\Ahttps://res\.cloudinary\.com/([a-zA-Z0-9_-]+)/video/authenticated/(?:s--[a-zA-Z0-9_-]+--/)?(?:v([0-9]+)/)?(skillpath-ai/lessons/videos/[0-9a-f-]{36})\.(mp4|webm|mov)\z~';

    private Cloudinary $cloudinary;

    public function __construct()
    {
        $this->cloudinary = new Cloudinary(config('services.cloudinary.url'));
    }

    /** @return array{url: string, public_id: string} */
    public function uploadImage(UploadedFile $file, string $folder): array
    {
        $path = $file->getRealPath();

        if ($path === false || ! is_readable($path)) {
            throw new RuntimeException('Unable to read the uploaded image.');
        }

        $result = $this->cloudinary->uploadApi()->upload($path, [
            'folder' => $folder,
            'resource_type' => 'image',
        ]);

        return [
            'url' => $result['secure_url'],
            'public_id' => $result['public_id'],
        ];
    }

    public function deleteImage(string $publicId): void
    {
        $result = $this->cloudinary->uploadApi()->destroy($publicId, [
            'resource_type' => 'image',
            'invalidate' => true,
        ]);

        if (! in_array($result['result'] ?? null, ['ok', 'not found'], true)) {
            throw new RuntimeException('Unable to delete image.');
        }
    }

    public function generateVideoUploadSignature(): array
    {
        $cloud = $this->cloudinary->configuration->cloud;

        $params = [
            'timestamp' => time(),
            'public_id' => 'skillpath-ai/lessons/videos/'.Str::uuid(),
            'type' => 'authenticated',
            'overwrite' => 'false',
            'allowed_formats' => 'mp4,webm,mov',
        ];

        $signature = ApiUtils::signParameters(
            $params,
            $cloud->apiSecret
        );

        return [
            ...$params,
            'signature' => $signature,
            'api_key' => $cloud->apiKey,
            'cloud_name' => $cloud->cloudName,
            'upload_url' => "https://api.cloudinary.com/v1_1/{$cloud->cloudName}/video/upload",
        ];
    }

    public function lessonVideoPlaybackUrl(string $url): ?string
    {
        if (! preg_match(self::LESSON_VIDEO_URL, $url, $parts)
            || $parts[1] !== $this->cloudinary->configuration->cloud->cloudName) {
            return null;
        }

        [, , $version, $publicId, $format] = $parts;

        return $this->generatePlaybackUrl($publicId, $format, $version === '' ? null : $version);
    }

    public function getVideoDetails(string $publicId): array
    {
        $result = $this->cloudinary->adminApi()->asset(
            $publicId,
            [
                'resource_type' => 'video',
                'type' => 'authenticated',
                'media_metadata' => true,
            ]
        );

        return [
            'public_id' => $result['public_id'] ?? null,
            'duration' => $result['duration'] ?? null,
            'format' => $result['format'] ?? null,
            'bytes' => $result['bytes'] ?? null,
            'width' => $result['width'] ?? null,
            'height' => $result['height'] ?? null,
        ];
    }

    public function deleteVideo(string $publicId): void
    {
        $result = $this->cloudinary->uploadApi()->destroy($publicId, [
            'resource_type' => 'video',
            'type' => 'authenticated',
            'invalidate' => true,
        ]);

        if (! in_array($result['result'] ?? null, ['ok', 'not found'], true)) {
            throw new RuntimeException('Unable to delete video.');
        }
    }

    public function generatePlaybackUrl(string $publicId, ?string $format = null, ?string $version = null): string
    {
        $video = $this->cloudinary->video($publicId)->deliveryType('authenticated');
        if ($format !== null) {
            $video->extension($format);
        }
        if ($version !== null) {
            $video->version($version);
        }
        $video->urlConfig->secure()->signUrl();

        return (string) $video->toUrl();
    }
}
