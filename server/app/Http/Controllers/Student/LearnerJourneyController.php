<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Services\Learning\LearnerJourney;
use App\Services\Learning\PersonalizedPathService;
use Illuminate\Http\Request;

class LearnerJourneyController extends Controller
{
    public function __invoke(Request $request, LearnerJourney $journey, PersonalizedPathService $plans): array
    {
        $enrollment = $request->user()->enrollments()->where('status', 'active')
            ->with('path', 'user', 'project')->first();
        if ($enrollment) {
            $plans->refresh($enrollment);
        }

        return ['journey' => $journey->for($enrollment), 'enrollment_id' => $enrollment?->id];
    }
}
