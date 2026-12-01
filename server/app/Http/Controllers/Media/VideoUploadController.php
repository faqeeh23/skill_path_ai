<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Services\CloudinaryService;
use App\Services\VideoVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class VideoUploadController extends Controller
{
    public function __construct(
        private readonly CloudinaryService $cloudinaryService
    ) {}

    public function signature(Request $request): JsonResponse
    {
        abort_unless(
            in_array($request->user()->role,
                ['admin', 'instructor'],
                true),
            403);

        $data = $this->cloudinaryService->generateVideoUploadSignature();

        Cache::put(
            'video_upload:'.$data['public_id'],
            [
                'user_id' => $request->user()->id,
                'status' => 'pending',
            ],

            now()->addHour()
        );

        return response()->json($data);
    }

    public function verify(
        Request $request,
        VideoVerificationService $verificationService
    ): JsonResponse {
        abort_unless(
            in_array(
                $request->user()->role,
                ['admin', 'instructor'],
                true
            ),
            403
        );

        $validated = $request->validate([
            'public_id' => ['required', 'string', 'max:255'],
        ]);

        $video = $verificationService->verify(
            $validated['public_id'],
            $request->user()->id
        );

        return response()->json([
            'message' => 'Video verified successfully.',
            'video' => $video,
        ]);
    }
}
