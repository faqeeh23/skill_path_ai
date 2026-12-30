<?php

use App\Http\Controllers\Admin\ActivityController;
use App\Http\Controllers\Admin\CareerGoalController;
use App\Http\Controllers\Admin\GenerateQuizController;
use App\Http\Controllers\Admin\PlacementAssessmentController;
use App\Http\Controllers\Admin\IconController;
use App\Http\Controllers\Admin\LessonController;
use App\Http\Controllers\Admin\LessonIndexController;
use App\Http\Controllers\Admin\PathController;
use App\Http\Controllers\Admin\PathInstructorController;
use App\Http\Controllers\Admin\ProcessVideoController;
use App\Http\Controllers\Admin\QuizController;
use App\Http\Controllers\Admin\SkillController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Auth\EmailChangeController;
use App\Http\Controllers\Billing\AdminBillingController;
use App\Http\Controllers\Billing\BillingController;
use App\Http\Controllers\InstructorWorkspaceController;
use App\Http\Controllers\LearningCatalogController;
use App\Http\Controllers\LearningPreferencesController;
use App\Http\Controllers\Media\LessonPlaybackController;
use App\Http\Controllers\Media\VideoUploadController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\Student\AssessmentController;
use App\Http\Controllers\Student\LearnerJourneyController;
use App\Http\Controllers\Student\ProjectProposalController;
use App\Http\Controllers\Student\TutorController;
use App\Http\Controllers\StudentDashboardController;
use App\Http\Controllers\StudentPathController;
use App\Http\Controllers\StudentSkillController;
use App\Services\EmailVerificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;

// Laravel numeric limits share a user/IP key unless a prefix is specified.
// Keep one bucket per action, shared by its routes across roles and resources.
Route::middleware('throttle:90,1,catalog')->group(function () {
    Route::get('/catalog/goals', [LearningCatalogController::class, 'goals']);
    Route::get('/catalog/paths', [LearningCatalogController::class, 'index']);
    Route::get('/catalog/paths/{slug}', [LearningCatalogController::class, 'show']);
});

Route::get('/session', function (Request $request) {
    $user = $request->user('sanctum');

    if ($user !== null) {
        Gate::forUser($user)->authorize('active-account');
    }

    return response()->json(['user' => $user])
        ->header('Cache-Control', 'private, no-store');
});

// Authenticated users
Route::middleware(['auth:sanctum', 'can:active-account'])->group(function () {

    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::post('/email/verification-code', function (
        Request $request,
        EmailVerificationService $verification
    ) {
        $validated = $request->validate([
            'code' => ['required', 'string', 'regex:/\A[0-9]{6}\z/'],
        ]);

        $verification->verify(
            $request->user(),
            $validated['code']
        );

        return response()->noContent();

    })->middleware('throttle:10,1,email-code');

});

Route::middleware(['auth:sanctum', 'auth:web', 'can:active-account', 'verified', 'password.confirm'])
    ->prefix('email/change')
    ->group(function () {
        Route::post('/request', [EmailChangeController::class, 'send'])
            ->middleware('throttle:5,1,email-change-request');
        Route::post('/verify', [EmailChangeController::class, 'verify'])
            ->middleware('throttle:10,1,email-change-verify');
    });

// Authenticated and verified users
Route::middleware(['auth:sanctum', 'can:active-account', 'verified'])->group(function () {

    // Student Routes
    Route::prefix('student')
        ->middleware('can:access-student')
        ->group(function () {

            Route::get('/lessons/{lesson}', [App\Http\Controllers\Student\LessonController::class, 'show']);
            Route::post('/lessons/{lesson}/unlock', [App\Http\Controllers\Student\LessonController::class, 'unlock'])->middleware('throttle:20,1,lesson-unlock');
            Route::put('/lessons/{lesson}/progress', [App\Http\Controllers\Student\LessonController::class, 'progress']);
            Route::get('/lessons/{lesson}/tutor/messages', [TutorController::class, 'index']);
            Route::post('/lessons/{lesson}/tutor/messages', [TutorController::class, 'store'])->middleware('throttle:10,1,tutor-message');
            Route::get('/assessments', [AssessmentController::class, 'index']);
            Route::get('/assessment-attempts/{attempt}', [AssessmentController::class, 'showAttempt']);
            Route::put('/assessment-attempts/{attempt}/draft', [AssessmentController::class, 'draft'])->middleware('throttle:90,1,assessment-draft');
            Route::post('/assessments/{quiz}/attempts', [AssessmentController::class, 'start'])->middleware('throttle:10,1,assessment-start');
            Route::post('/assessment-attempts/{attempt}/submit', [AssessmentController::class, 'submit'])->middleware('throttle:10,1,assessment-submit');
            Route::get('/dashboard', StudentDashboardController::class);
            Route::get('/journey', LearnerJourneyController::class);
            Route::get('/lessons/{lesson}/transcript', [App\Http\Controllers\Student\LessonController::class, 'transcript']);
            Route::get('/skills', StudentSkillController::class);
            Route::get('/paths', [StudentPathController::class, 'index']);
            Route::put('/paths/{path:slug}', [StudentPathController::class, 'activate'])->middleware('feature:learning_path');

        });

    // Admin Routes
    Route::prefix('admin')
        ->middleware('can:access-admin')
        ->group(function () {
            Route::apiResource('users', UserController::class)->only(['index', 'show', 'update']);
            Route::post('/instructors', [UserController::class, 'storeInstructor']);

            Route::apiResource('career-goals', CareerGoalController::class)->only(['index', 'store']);
            Route::put('/career-goals/{careerGoal}', [CareerGoalController::class, 'update']);
            Route::get('/career-goals/{careerGoal}', [CareerGoalController::class, 'show']);
            Route::delete('/career-goals/{careerGoal}', [CareerGoalController::class, 'destroy']);
            Route::apiResource('skills', SkillController::class);
            Route::get('/skill-options', [SkillController::class, 'options']);
            Route::post('/skills/{skill}/quizzes/generate', GenerateQuizController::class)->middleware('throttle:3,1,quiz-generation');
            Route::get('/reviewer-options', [PathInstructorController::class, 'options']);
            Route::get('/paths/{path}/instructors', [PathInstructorController::class, 'index']);
            Route::put('/paths/{path}/instructors', [PathInstructorController::class, 'update']);
            Route::get('/quiz-generation-requests', [GenerateQuizController::class, 'requests']);
            Route::get('/quizzes/generation-skills', [GenerateQuizController::class, 'skills']);
            Route::get('/placement-assessments/paths', [PlacementAssessmentController::class, 'paths']);
            Route::get('/placement-assessments/paths/{path}', [PlacementAssessmentController::class, 'show']);
            Route::post('/placement-assessments/paths/{path}/generate', [PlacementAssessmentController::class, 'generate'])->middleware('throttle:3,1,quiz-generation');
            Route::get('/path-templates', [PathController::class, 'templates']);
            Route::apiResource('paths', PathController::class)->only(['index', 'show', 'store', 'update']);
            Route::post('/lessons/{lesson}/index', LessonIndexController::class)->middleware('throttle:5,1,lesson-index');
            Route::post('/lessons/{lesson}/process', ProcessVideoController::class)->middleware('throttle:5,1,lesson-process');
            Route::delete('/lessons/{lesson}/process', [ProcessVideoController::class, 'cancel']);
            Route::patch('/lessons/{lesson}/archive', [LessonController::class, 'archive']);
            Route::patch('/lessons/{lesson}/publish', [LessonController::class, 'publish']);
            Route::patch('/lessons/{lesson}/reject', [LessonController::class, 'reject']);
            Route::apiResource('lessons', LessonController::class)->only(['index', 'show', 'store', 'update', 'destroy']);
            Route::get('/quizzes/{quiz}/submissions', [QuizController::class, 'submissions']);
            Route::apiResource('quizzes', QuizController::class)->only(['index', 'show', 'store', 'update']);
            Route::get('/enrollments', [ActivityController::class, 'enrollments']);
            Route::get('/enrollments/{enrollment}', [ActivityController::class, 'enrollment']);
            Route::get('/projects', [ActivityController::class, 'projects']);
            Route::get('/projects/{project}', [ActivityController::class, 'project']);
            Route::get('/statistics', [ActivityController::class, 'statistics']);
            Route::get('/icons', [IconController::class, 'index']);
        });

    Route::post('/media/videos/signature', [VideoUploadController::class, 'signature'])
        ->middleware('throttle:10,1,video-signature');
    Route::post('/media/videos/verify', [VideoUploadController::class, 'verify'])
        ->middleware('throttle:10,1,video-verify');
    Route::get('/lessons/{lesson}/playback', [LessonPlaybackController::class, 'show'])
        ->middleware('throttle:30,1,lesson-playback');
});

Route::middleware(['auth:sanctum', 'can:active-account', 'verified'])->group(function () {
    Route::get('/learning-preferences', [LearningPreferencesController::class, 'show']);
    Route::put('/learning-preferences', [LearningPreferencesController::class, 'update']);
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::put('/notifications/read', [NotificationController::class, 'read']);
    Route::middleware('can:access-student')->prefix('student')->group(function () {
        Route::get('/project-proposals', [ProjectProposalController::class, 'index']);
        Route::post('/project-proposals', [ProjectProposalController::class, 'store'])->middleware(['throttle:10,1,project-proposal', 'feature:project_proposal']);
    });
    Route::middleware('can:access-instructor')->prefix('instructor')->controller(InstructorWorkspaceController::class)->group(function () {
        Route::get('/quiz-generation-requests', [GenerateQuizController::class, 'requests']);
        Route::get('/overview', 'overview');
        Route::get('/skills', 'skills');
        Route::get('/paths', 'paths');
        Route::get('/lessons', 'lessons');
        Route::get('/lessons/{lesson}', 'lesson');
        Route::post('/lessons', 'saveLesson');
        Route::put('/lessons/{lesson}', 'saveLesson');
        Route::post('/lessons/{lesson}/submit', 'submitLesson');
        Route::post('/lessons/{lesson}/process', ProcessVideoController::class)->middleware('throttle:5,1,lesson-process');
        Route::get('/quizzes', 'quizzes');
        Route::get('/quizzes/generation-skills', 'quizGenerationSkills');
        Route::get('/quizzes/{quiz}', 'quiz');
        Route::post('/quizzes', [QuizController::class, 'store']);
        Route::put('/quizzes/{quiz}', [QuizController::class, 'update']);
        Route::post('/skills/{skill}/quizzes/generate', GenerateQuizController::class)->middleware('throttle:3,1,quiz-generation');
        Route::get('/students', 'students');
        Route::get('/projects', 'projects');
        Route::put('/projects/{project}', 'review');
    });
});

Route::get('/plans', [BillingController::class, 'plans'])->middleware('throttle:60,1,plans');
Route::middleware(['auth:sanctum', 'can:active-account', 'verified', 'can:access-student'])->prefix('billing')->group(function () {
    Route::get('/subscription', [BillingController::class, 'subscription']);
    Route::get('/entitlements', [BillingController::class, 'subscription']);
    Route::get('/usage', [BillingController::class, 'subscription']);
    Route::post('/trial', [BillingController::class, 'trial'])->middleware('throttle:5,1,billing-trial');
    Route::post('/checkout', [BillingController::class, 'checkout'])->middleware('throttle:10,1,billing-checkout');
    Route::post('/reconcile', [BillingController::class, 'reconcile'])->middleware('throttle:5,1,billing-reconcile');
    Route::post('/portal', [BillingController::class, 'portal'])->middleware('throttle:10,1,billing-portal');
    Route::get('/invoices', [BillingController::class, 'invoices']);
});
Route::middleware(['auth:sanctum', 'can:active-account', 'verified', 'can:access-admin'])->group(function () {
    Route::get('/admin/subscriptions', [AdminBillingController::class, 'index']);
    Route::get('/admin/billing/statistics', [AdminBillingController::class, 'statistics']);
});
