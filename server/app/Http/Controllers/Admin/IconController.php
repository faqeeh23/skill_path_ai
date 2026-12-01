<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\IconCatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IconController extends Controller
{
    public function index(Request $request, IconCatalogService $catalog): JsonResponse
    {
        $response = response()->json($catalog->all())->header('Cache-Control', 'private, no-cache');
        $response->setEtag(hash('sha256', $response->getContent()));
        $response->isNotModified($request);

        return $response;
    }
}
