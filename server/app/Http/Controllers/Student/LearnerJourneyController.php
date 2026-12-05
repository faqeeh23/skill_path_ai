<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Services\Learning\LearnerJourney;
use Illuminate\Http\Request;

class LearnerJourneyController extends Controller
{
    public function __invoke(Request $request, LearnerJourney $journey): array
    {
        $enrollment = $request->user()->enrollments()->where('status', 'active')
            ->with('path', 'user', 'project')->first();

        return ['journey' => $journey->for($enrollment), 'enrollment_id' => $enrollment?->id];
    }
}
