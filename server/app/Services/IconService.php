<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Throwable;

class IconService
{
    public function __construct(
        private CloudinaryService $cloudinary,
        private IconCatalogService $catalog,
    ) {}

    public function resolve(Request $request, string $folder, bool $multiple = false): array
    {
        $validated = $request->validate([
            'icon_url' => ['prohibited'],
            'icon_public_id' => ['prohibited'],
            'library_icons' => ['prohibited'],
            'icon_mode' => ['required', Rule::in(['keep', 'library', 'upload', 'remove'])],
            'icon_key' => [
                Rule::requiredIf($request->input('icon_mode') === 'library' && (! $multiple || ! $request->filled('icon_keys'))),
                'prohibited_unless:icon_mode,library', 'prohibits:icon_keys', 'nullable', 'string', 'max:255',
            ],
            'icon' => ['required_if:icon_mode,upload', 'prohibited_unless:icon_mode,upload', 'nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:1024'],
            'icon_keys' => $multiple ? ['prohibited_unless:icon_mode,library', 'sometimes', 'array', 'list', 'min:1'] : ['prohibited'],
            'icon_keys.*' => ['required', 'string', 'max:255', 'distinct:strict'],
        ]);

        $mode = $validated['icon_mode'];
        if ($multiple && $mode === 'library') {
            $icons = $this->catalog->resolveMany(
                $validated['icon_keys'] ?? [$validated['icon_key']],
                isset($validated['icon_keys']) ? 'icon_keys' : 'icon_key',
            );

            return ['icon_url' => $icons[0]['url'], 'icon_public_id' => null, 'library_icons' => $icons];
        }

        $data = match ($mode) {
            'keep' => [],
            'library' => $this->catalog->resolve($validated['icon_key']),
            'upload' => $this->upload($request, $folder),
            'remove' => ['icon_url' => null, 'icon_public_id' => null],
        };

        return $multiple && $mode !== 'keep' ? $data + ['library_icons' => null] : $data;
    }

    private function upload(Request $request, string $folder): array
    {
        try {
            $image = $this->cloudinary->uploadImage($request->file('icon'), $folder);
        } catch (Throwable $error) {
            Log::warning('Icon upload failed.', ['folder' => $folder, 'exception' => $error::class]);
            abort(500, 'Unable to upload the icon. Try again.');
        }

        return ['icon_url' => $image['url'], 'icon_public_id' => $image['public_id']];
    }

    public function cleanup(?string $publicId): void
    {
        if ($publicId === null || $publicId === '') {
            return;
        }

        try {
            $this->cloudinary->deleteImage($publicId);
        } catch (Throwable $error) {
            Log::warning('Icon cleanup failed.', ['public_id' => $publicId, 'exception' => $error::class]);
        }
    }
}
