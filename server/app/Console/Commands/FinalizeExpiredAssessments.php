<?php

namespace App\Console\Commands;

use App\Models\QuizSubmission;
use App\Services\Assessment\QuizSubmissionService;
use Illuminate\Console\Command;

class FinalizeExpiredAssessments extends Command
{
    protected $signature = 'assessments:finalize-expired';

    protected $description = 'Score only saved pre-deadline answers for overdue attempts.';

    public function handle(QuizSubmissionService $service): int
    {
        QuizSubmission::whereNull('submitted_at')->with('quiz', 'enrollment')->orderBy('id')->chunkById(100, function ($attempts) use ($service) {
            foreach ($attempts as $attempt) {
                $service->finalizeExpired($attempt);
            }
        });

        return self::SUCCESS;
    }
}
