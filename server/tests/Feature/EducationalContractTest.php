<?php

namespace Tests\Feature;

use App\Jobs\GenerateQuizJob;
use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Quiz;
use App\Models\Skill;
use App\Models\User;
use App\Services\Assessment\QuizSubmissionService;
use App\Services\Learning\CurriculumCoverageService;
use App\Services\Learning\EnrollmentCompletionService;
use App\Services\Learning\LearningWork;
use App\Services\Learning\PersonalizedPathService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class EducationalContractTest extends TestCase
{
    use RefreshDatabase;

    private function curriculum(int $count = 1): array
    {
        $student = User::factory()->create();
        $teacher = User::factory()->create(['role' => 'instructor']);
        $goal = CareerGoal::create(['name' => 'Web', 'slug' => 'web']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web', 'is_active' => true]);
        $skills = collect();
        for ($i = 0; $i < $count; $i++) {
            $skill = Skill::create(['name' => 'Outcome '.$i, 'slug' => 'outcome-'.$i]);
            $path->skills()->attach($skill->id, ['is_required' => true, 'sequence' => $i + 1, 'target_mastery' => 0.8, 'importance_score' => 1]);
            Lesson::create(['title' => 'Lesson '.$i, 'skill_id' => $skill->id, 'instructor_id' => $teacher->id,
                'video_url' => "https://example.test/lesson-$i.mp4",
                'status' => 'published', 'processing_status' => 'ready', 'difficulty_level' => 'beginner', 'transcript' => str_repeat('Teaching context. ', 10)]);
            $skills->push($skill);
        }
        $enrollment = $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);

        return [$student, $teacher, $path, $skills, $enrollment];
    }

    private function quiz($path, $skills, bool $placement = true, int $questions = 1): array
    {
        $quiz = Quiz::create(['path_id' => $placement ? $path->id : null, 'skill_id' => $placement ? null : $skills->first()->id,
            'title' => $placement ? 'Placement' : 'Checkpoint', 'status' => 'published', 'source' => 'manual', 'time_limit_minutes' => 10]);
        $correct = $wrong = [];
        for ($i = 0; $i < $questions; $i++) {
            $skill = $skills[$i % $skills->count()];
            $q = $quiz->questions()->create(['skill_id' => $skill->id, 'text' => 'Question '.$i, 'position' => $i, 'points' => 1]);
            $correct[$q->id] = $q->options()->create(['text' => 'Correct', 'is_correct' => true, 'position' => 0])->id;
            $wrong[$q->id] = $q->options()->create(['text' => 'Wrong', 'is_correct' => false, 'position' => 1])->id;
        }

        return [$quiz, $correct, $wrong];
    }

    public function test_rejected_restart_commits_expired_answers_and_the_result_once(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum();
        [$quiz, $correct] = $this->quiz($path, $skills);
        $quiz->update(['max_attempts' => 1]);
        $attempt = app(QuizSubmissionService::class)->start($enrollment, $quiz);
        $this->actingAs($student)->putJson("/api/student/assessment-attempts/{$attempt->id}/draft", [
            'revision' => 0, 'answers' => $correct,
        ])->assertOk();
        $this->travel(11)->minutes();
        $this->postJson("/api/student/assessments/{$quiz->id}/attempts")->assertConflict();
        $this->assertSame($attempt->id, $enrollment->completedPlacementId());
        $this->assertTrue($attempt->refresh()->score_result['expired']);
        $this->assertEquals(1, $attempt->score_result['score']);
        $this->artisan('assessments:finalize-expired')->assertExitCode(0);
        $this->assertDatabaseCount('quiz_answers', 1);
        $this->assertDatabaseCount('quiz_submissions', 1);
    }

    public function test_placement_has_only_one_open_attempt_across_published_quizzes(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(2);
        [$first] = $this->quiz($path, $skills);
        [$second] = $this->quiz($path, $skills->slice(1)->values());
        $attempt = app(QuizSubmissionService::class)->start($enrollment, $second);
        $this->actingAs($student)->postJson("/api/student/assessments/{$first->id}/attempts")->assertConflict();
        $this->getJson('/api/student/journey')->assertJsonPath('journey.quiz_id', $second->id)
            ->assertJsonPath('journey.resume_href', '/dashboard/assessment?attempt='.$attempt->id);
        $this->assertDatabaseCount('quiz_submissions', 1);
    }

    public function test_admin_sees_snapshot_score_after_skipping_previously_measured_questions(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(2);
        $student->skills()->attach($skills[0]->id, ['mastery_score' => 0.9]);
        [$quiz, $correct] = $this->quiz($path, $skills, true, 2);
        $service = app(QuizSubmissionService::class);
        $attempt = $service->start($enrollment, $quiz);
        $service->submit($attempt, array_slice($correct, 1, 1, true));
        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->getJson("/api/admin/quizzes/{$quiz->id}/submissions")->assertOk()
            ->assertJsonPath('data.0.score_percent', 100);
    }

    public function test_resume_respects_new_prerequisites_even_for_started_work(): void
    {
        [$student, , , $skills, $enrollment] = $this->curriculum(2);
        foreach ($skills as $skill) {
            $student->skills()->attach($skill->id, ['mastery_score' => 0]);
        }
        app(PersonalizedPathService::class)->generate($enrollment);
        $skills[1]->prerequisites()->attach($skills[0]->id);
        $blocked = $skills[1]->lessons()->sole();
        $first = $skills[0]->lessons()->sole();
        $enrollment->pathItems()->where('lesson_id', $blocked->id)->update(['last_position_seconds' => 42]);
        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('journey.lesson_id', $first->id)
            ->assertJsonPath('journey.resume_href', '/dashboard/lessons/'.$first->id);
    }

    public function test_checkpoint_recommendation_skips_exhausted_quizzes_but_allows_resume(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum();
        $student->skills()->attach($skills[0]->id, ['mastery_score' => 0]);
        app(PersonalizedPathService::class)->generate($enrollment);
        $enrollment->pathItems()->update(['completed_at' => now()]);
        [$first, , $wrong] = $this->quiz($path, $skills, false);
        $first->update(['max_attempts' => 1]);
        [$second] = $this->quiz($path, $skills, false);
        $service = app(QuizSubmissionService::class);
        $attempt = $service->start($enrollment, $first);
        $this->actingAs($student)->getJson('/api/student/journey')->assertJsonPath('journey.quiz_id', $first->id);
        $service->submit($attempt, $wrong);
        $this->getJson('/api/student/journey')->assertJsonPath('journey.quiz_id', $second->id);
    }

    public function test_placement_gates_generation_and_second_path_reuses_even_zero_evidence(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(2);
        app(PersonalizedPathService::class)->generate($enrollment);
        $this->assertDatabaseCount('path_items', 0);
        [$quiz] = $this->quiz($path, $skills, true, 2);
        $student->skills()->attach($skills[0]->id, ['mastery_score' => 0]);
        $attempt = app(QuizSubmissionService::class)->start($enrollment, $quiz);
        $this->assertCount(1, $attempt->question_snapshot);
        $this->assertSame($skills[1]->id, $attempt->question_snapshot[0]['skill_id']);
        $this->assertSame($attempt->id, app(QuizSubmissionService::class)->start($enrollment, $quiz)->id);
        $this->actingAs($student)->getJson('/api/student/assessment-attempts/'.$attempt->id)
            ->assertOk()->assertJsonMissingPath('questions.0.options.0.is_correct');
    }

    public function test_one_submitted_placement_opens_the_next_eligible_video_even_with_partial_coverage(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(3);
        [$quiz, , $wrong] = $this->quiz($path, $skills->take(1));
        [$another] = $this->quiz($path, $skills->slice(1)->values());
        $skills[0]->lessons()->update(['status' => 'draft']);
        $skills[1]->prerequisites()->attach($skills[0]->id);
        $video = $skills[2]->lessons()->sole();
        $video->update(['video_url' => 'https://example.test/lesson.mp4']);
        $this->actingAs($student);
        $id = $this->postJson("/api/student/assessments/{$quiz->id}/attempts")->assertCreated()->json('id');
        $this->getJson('/api/student/journey')->assertJsonPath('journey.placement_completed', false)
            ->assertJsonPath('journey.step', 'placement');
        $this->assertDatabaseCount('path_items', 0);
        $this->postJson("/api/student/assessment-attempts/{$id}/submit", ['answers' => $wrong])
            ->assertOk()->assertJsonPath('score', 0);
        $this->assertSame($video->id, $enrollment->pathItems()->sole()->lesson_id);
        $this->assertDatabaseMissing('user_skills', ['user_id' => $student->id, 'skill_id' => $skills[2]->id]);
        foreach (['journey', 'dashboard', 'paths', 'assessments'] as $page) {
            $this->getJson('/api/student/'.$page)->assertOk()
                ->assertJsonPath('journey.placement_completed', true)
                ->assertJsonPath('journey.placement_attempt_id', $id)
                ->assertJsonPath('journey.step', 'learning')
                ->assertJsonPath('journey.href', '/dashboard/lessons/'.$video->id);
        }
        $this->getJson('/api/student/assessments')->assertJsonPath('quizzes', [])
            ->assertJsonPath('attempts.0.resumable', false);
        $this->getJson("/api/student/assessment-attempts/{$id}")->assertJsonPath('enrollment_id', $enrollment->id);
        $this->postJson("/api/student/assessments/{$another->id}/attempts")->assertConflict();
        $this->getJson('/api/student/lessons/'.$video->id)->assertOk();
        $this->assertDatabaseCount('path_items', 1);
    }

    public function test_resume_opens_active_attempt_then_saved_video_after_expiry(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum();
        [$placement, , $wrong] = $this->quiz($path, $skills);
        $service = app(QuizSubmissionService::class);
        $attempt = $service->start($enrollment, $placement);
        $this->actingAs($student)->getJson('/api/student/journey')->assertOk()
            ->assertJsonPath('journey.resume_href', '/dashboard/assessment?attempt='.$attempt->id);
        $service->submit($attempt, $wrong);
        $video = $skills[0]->lessons()->sole();
        $this->putJson("/api/student/lessons/{$video->id}/progress", ['position_seconds' => 42])->assertNoContent();
        $this->getJson("/api/student/lessons/{$video->id}")->assertOk()->assertJsonPath('skill_quizzes_href', null);
        [$quiz] = $this->quiz($path, $skills, false);
        $this->getJson("/api/student/lessons/{$video->id}")->assertOk()
            ->assertJsonPath('skill_quizzes_href', '/dashboard/assessment?skill='.$skills[0]->id);
        $checkpoint = $service->start($enrollment, $quiz);
        $this->getJson('/api/student/journey')->assertJsonPath('journey.resume_href', '/dashboard/assessment?attempt='.$checkpoint->id);
        $this->travel(11)->minutes();
        $this->getJson('/api/student/journey')->assertJsonPath('journey.resume_href', '/dashboard/lessons/'.$video->id);
        $this->assertSame(2, $enrollment->quizSubmissions()->count());
    }

    public function test_resume_preserves_assigned_video_when_curriculum_mapping_changes(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(2);
        $video = $skills[0]->lessons()->sole();
        $video->update(['duration_seconds' => 882]);
        $path->skills()->detach($skills[0]->id);
        $item = $enrollment->pathItems()->create(['lesson_id' => $video->id, 'sequence' => 1, 'last_position_seconds' => 282]);
        $this->actingAs($student)->getJson('/api/student/journey')->assertOk()
            ->assertJsonPath('journey.step', 'missing_placement')
            ->assertJsonPath('journey.resume_href', '/dashboard/lessons/'.$video->id);
        $this->getJson('/api/student/lessons/'.$video->id)->assertOk()->assertJsonPath('position_seconds', 282);
        $item->update(['completed_at' => now()]);
        $this->getJson('/api/student/journey')->assertJsonPath('journey.resume_href', '/dashboard/lessons/'.$video->id.'?resume=1');
        $video->update(['status' => 'archived']);
        $this->getJson('/api/student/journey')->assertJsonPath('journey.resume_href', null);
    }

    public function test_completed_placement_recovers_when_a_lesson_is_published_later(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(2);
        [$quiz, $correct] = $this->quiz($path, $skills);
        $video = $skills[1]->lessons()->sole();
        $video->update(['status' => 'draft']);
        $service = app(QuizSubmissionService::class);
        $service->submit($service->start($enrollment, $quiz), $correct);
        $this->actingAs($student)->getJson('/api/student/journey')
            ->assertJsonPath('journey.placement_completed', true)->assertJsonPath('journey.step', 'missing_curriculum');
        $video->update(['status' => 'published']);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('journey.lesson_id', $video->id);
        $this->assertSame(1, $enrollment->quizSubmissions()->count());
        $this->assertDatabaseCount('path_items', 1);
    }

    public function test_mastered_items_become_optional_without_invalid_source_or_history_deletion(): void
    {
        [$student, , , $skills, $enrollment] = $this->curriculum();
        $student->skills()->attach($skills[0]->id, ['mastery_score' => 0.2]);
        $planner = app(PersonalizedPathService::class);
        $planner->generate($enrollment);
        $item = $enrollment->pathItems()->firstOrFail();
        $student->skills()->updateExistingPivot($skills[0]->id, ['mastery_score' => 1]);
        $planner->generate($enrollment);
        $planner->generate($enrollment);
        $this->assertDatabaseCount('path_items', 1);
        $this->assertSame('placement', $item->fresh()->source);
        $this->assertFalse(app(LearningWork::class)->items($enrollment)->first()->is_required_work);
        $item->update(['completed_at' => now()]);
        $planner->generate($enrollment);
        $this->assertNotNull($item->fresh()->completed_at);
    }

    public function test_two_wrong_answers_trigger_remediation_even_at_eighty_percent(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum();
        $student->skills()->attach($skills[0]->id, ['mastery_score' => 0.3]);
        app(PersonalizedPathService::class)->generate($enrollment);
        [$quiz, $correct, $wrong] = $this->quiz($path, $skills, false, 10);
        $answers = $correct;
        foreach (array_slice($wrong, 0, 2, true) as $q => $option) {
            $answers[$q] = $option;
        }
        $service = app(QuizSubmissionService::class);
        $attempt = $service->start($enrollment, $quiz);
        $result = $service->submit($attempt, $answers);
        $this->assertSame(0.8, $result['score']);
        $this->assertDatabaseHas('path_items', ['enrollment_id' => $enrollment->id, 'source' => 'remedial', 'trigger_submission_id' => $attempt->id]);
    }

    public function test_one_wrong_or_placement_does_not_trigger_checkpoint_remediation(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum();
        [$placement, , $wrong] = $this->quiz($path, $skills, true, 2);
        $service = app(QuizSubmissionService::class);
        $service->submit($service->start($enrollment, $placement), $wrong);
        $this->assertSame(0, $enrollment->pathItems()->where('source', 'remedial')->count());
        [$checkpoint, , $wrong] = $this->quiz($path, $skills, false);
        $service->submit($service->start($enrollment, $checkpoint), $wrong);
        $this->assertSame(0, $enrollment->pathItems()->where('source', 'remedial')->count());
    }

    public function test_expiry_scores_saved_answers_ignores_late_payload_and_is_idempotent(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum();
        [$quiz, $correct, $wrong] = $this->quiz($path, $skills);
        $quiz->update(['max_attempts' => 1]);
        $this->actingAs($student);
        $id = $this->postJson('/api/student/assessments/'.$quiz->id.'/attempts')->assertCreated()->json('id');
        $url = '/api/student/assessment-attempts/'.$id;
        $this->putJson($url.'/draft', ['revision' => 0, 'answers' => $correct])->assertOk();
        $this->travel(11)->minutes();
        $this->putJson($url.'/draft', ['revision' => 1, 'answers' => $wrong])->assertConflict();
        $this->postJson($url.'/submit', ['answers' => $wrong])->assertOk()->assertJsonPath('score', 1)->assertJsonPath('expired', true);
        $this->artisan('assessments:finalize-expired')->assertExitCode(0);
        $this->getJson($url)->assertOk()->assertJsonPath('result.score', 1);
        $this->assertDatabaseCount('quiz_answers', 1);
        $this->postJson('/api/student/assessments/'.$quiz->id.'/attempts')->assertConflict();
        $this->assertSame(1, $enrollment->quizSubmissions()->count());
    }

    public function test_completion_and_project_scope_remain_unapproved_and_idea_is_saved(): void
    {
        Queue::fake();
        config(['ai.token' => 'configured']);
        [$student, , , $skills, $enrollment] = $this->curriculum();
        $student->skills()->attach($skills[0]->id, ['mastery_score' => 1]);
        $enrollment->project()->create(['title' => 'Idea', 'description' => 'A meaningful educational project idea.', 'status' => 'approved']);
        $completion = app(EnrollmentCompletionService::class)->for($enrollment->fresh());
        $this->assertFalse($completion['complete']);
        $this->assertFalse($completion['policy_approved']);
        $payload = ['title' => 'Revised idea', 'description' => 'A sufficiently detailed idea for instructor review.', 'proposal_revision' => 0];
        $this->actingAs($student)->postJson('/api/student/project-proposals', $payload)->assertOk()->assertJsonPath('ai_review_status', 'unavailable');
        Queue::assertNothingPushed();
        $this->postJson('/api/student/project-proposals', $payload)->assertConflict();
    }

    public function test_explicit_instructor_assignment_allows_review_without_any_lesson_plan(): void
    {
        [$student, $teacher, $path, , $enrollment] = $this->curriculum();
        $project = $enrollment->project()->create(['title' => 'Idea', 'description' => 'A meaningful educational project idea.', 'status' => 'proposed']);
        $this->actingAs($teacher)->getJson('/api/instructor/projects')->assertOk()->assertJsonPath('total', 0);
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->putJson('/api/admin/paths/'.$path->id.'/instructors', ['instructor_ids' => [$teacher->id]])->assertOk();
        $this->actingAs($teacher)->getJson('/api/instructor/projects')->assertOk()->assertJsonPath('total', 1);
        $payload = ['status' => 'needs_changes', 'feedback' => 'Please describe your intended users.', 'proposal_revision' => 0];
        $this->putJson('/api/instructor/projects/'.$project->id, $payload)->assertOk();
        $this->actingAs(User::factory()->create(['role' => 'instructor']))->putJson('/api/instructor/projects/'.$project->id, $payload)->assertNotFound();
        $this->actingAs($student)->putJson('/api/admin/paths/'.$path->id.'/instructors', ['instructor_ids' => [$teacher->id]])->assertForbidden();
    }

    public function test_generation_failure_is_persistent_role_scoped_and_retry_uses_same_request(): void
    {
        Queue::fake();
        config(['ai.token' => 'configured']);
        [, $teacher, , $skills] = $this->curriculum();
        $url = '/api/instructor/skills/'.$skills[0]->id.'/quizzes/generate';
        $this->actingAs($teacher);
        $id = $this->postJson($url)->assertAccepted()->json('request_id');
        $this->postJson($url)->assertAccepted()->assertJsonPath('request_id', $id);
        Queue::assertPushed(GenerateQuizJob::class, 1);
        (new GenerateQuizJob($skills[0]->id, $teacher->id, $id))->failed(new \RuntimeException('Internal test failure'));
        $this->getJson('/api/instructor/quiz-generation-requests')->assertOk()->assertJsonPath('0.status', 'failed');
        $this->postJson($url)->assertAccepted()->assertJsonPath('request_id', $id);
        $this->assertDatabaseCount('quiz_generation_requests', 1);
        $this->actingAs(User::factory()->create(['role' => 'instructor']))->getJson('/api/instructor/quiz-generation-requests')->assertExactJson([]);
    }

    public function test_transcript_is_optional_owner_scoped_and_unrelated_quiz_does_not_cover_placement(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum();
        $lesson = Lesson::firstOrFail();
        $enrollment->pathItems()->create(['lesson_id' => $lesson->id, 'sequence' => 1]);
        $this->actingAs($student)->getJson('/api/student/lessons/'.$lesson->id)->assertOk()->assertJsonMissingPath('lesson.transcript');
        $this->getJson('/api/student/lessons/'.$lesson->id.'/transcript')->assertOk()->assertJsonPath('transcript', $lesson->transcript);
        $this->actingAs(User::factory()->create())->getJson('/api/student/lessons/'.$lesson->id.'/transcript')->assertNotFound();
        $this->quiz($path, $skills, false);
        $coverage = app(CurriculumCoverageService::class)->forPath($path);
        $this->assertTrue($coverage['curriculum_ready']);
        $this->assertFalse($coverage['placement_ready']);
    }

    public function test_next_video_tracks_live_weighted_gaps_resume_and_completion_across_pages(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(3);
        foreach ($skills as $skill) {
            $student->skills()->attach($skill->id, ['mastery_score' => 0.2]);
            $skill->lessons()->update(['duration_seconds' => 600]);
        }
        $videos = $skills->map(fn ($skill) => $skill->lessons()->sole()->id);
        app(PersonalizedPathService::class)->generate($enrollment);
        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('daily_plan.lessons.*.id', $videos->all());

        $student->skills()->updateExistingPivot($skills[0]->id, ['mastery_score' => 0.9]);
        $path->skills()->updateExistingPivot($skills[1]->id, ['importance_score' => 0.5]);
        foreach (['journey', 'dashboard', 'paths'] as $page) {
            $this->getJson('/api/student/'.$page)->assertOk()->assertJsonPath('journey.lesson_id', $videos[2]);
        }
        $this->getJson('/api/student/dashboard')->assertJsonPath('next_lesson.id', $videos[2])
            ->assertJsonPath('daily_plan.lessons.*.id', [$videos[2], $videos[1]]);
        $progress = '/api/student/lessons/'.$videos[1].'/progress';
        $this->putJson($progress, ['position_seconds' => 120])->assertNoContent();
        $this->getJson('/api/student/dashboard')->assertJsonPath('next_lesson.id', $videos[1])
            ->assertJsonPath('daily_plan.lessons.0.minutes', 8);
        $this->putJson($progress, ['position_seconds' => 600, 'completed' => true])->assertNoContent();
        $this->getJson('/api/student/journey')->assertJsonPath('journey.lesson_id', $videos[2]);
        $this->putJson('/api/student/lessons/'.$videos[2].'/progress', ['position_seconds' => 600, 'completed' => true])->assertNoContent();
        $this->quiz($path, $skills->slice(1)->values(), false);
        [$checkpoint] = $this->quiz($path, $skills->slice(2)->values(), false);
        $this->getJson('/api/student/dashboard')->assertJsonPath('next_lesson', null)
            ->assertJsonPath('daily_plan.lessons', [])->assertJsonPath('journey.quiz_id', $checkpoint->id);
        $this->assertSame(3, $enrollment->pathItems()->count());
    }

    public function test_old_assignments_wait_for_prerequisites_and_unknown_duration_never_skips_a_video(): void
    {
        [$student, , , $skills, $enrollment] = $this->curriculum(2);
        $student->skills()->attach([$skills[0]->id => ['mastery_score' => 0.4], $skills[1]->id => ['mastery_score' => 0]]);
        $first = $skills[0]->lessons()->sole();
        $later = $skills[1]->lessons()->sole();
        $later->update(['duration_seconds' => 300]);
        app(PersonalizedPathService::class)->generate($enrollment);
        $skills[1]->prerequisites()->attach($skills[0]->id);
        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('journey.lesson_id', $first->id)->assertJsonPath('daily_plan.lessons.0.id', $first->id)
            ->assertJsonPath('daily_plan.lessons.0.minutes', null)->assertJsonCount(1, 'daily_plan.lessons');
        $this->putJson('/api/student/lessons/'.$first->id.'/progress', ['position_seconds' => 5, 'completed' => true])->assertNoContent();
        $this->getJson('/api/student/dashboard')->assertJsonPath('next_lesson', null)->assertJsonPath('daily_plan.lessons', []);
        $student->skills()->updateExistingPivot($skills[0]->id, ['mastery_score' => 0.8]);
        $this->getJson('/api/student/dashboard')->assertJsonPath('next_lesson.id', $later->id);
    }

    public function test_ready_video_uses_nearest_level_before_creation_order(): void
    {
        [$student, $teacher, , $skills, $enrollment] = $this->curriculum();
        $skills[0]->lessons()->update(['video_url' => null]);
        $student->skills()->attach($skills[0]->id, ['mastery_score' => 0.2]);
        foreach (['advanced', 'intermediate'] as $level) {
            $skills[0]->lessons()->create(['title' => $level, 'instructor_id' => $teacher->id,
                'video_url' => "https://example.test/{$level}.mp4", 'difficulty_level' => $level,
                'status' => 'published', 'processing_status' => 'ready']);
        }
        app(PersonalizedPathService::class)->generate($enrollment);
        $this->assertSame('intermediate', $enrollment->pathItems()->sole()->lesson->difficulty_level);
    }

    public function test_prerequisites_block_dependents_and_lesson_selection_matches_difficulty(): void
    {
        [$student, $teacher, , $skills, $enrollment] = $this->curriculum(2);
        $skills[1]->prerequisites()->attach($skills[0]->id);
        $student->skills()->attach([$skills[0]->id => ['mastery_score' => 0.2], $skills[1]->id => ['mastery_score' => 0.5]]);
        Lesson::where('skill_id', $skills[0]->id)->update(['difficulty_level' => 'advanced']);
        $matched = Lesson::create(['title' => 'Matching basics', 'skill_id' => $skills[0]->id, 'instructor_id' => $teacher->id,
            'video_url' => 'https://example.test/basics.mp4',
            'difficulty_level' => 'beginner', 'status' => 'published', 'processing_status' => 'ready']);
        $planner = app(PersonalizedPathService::class);
        $planner->generate($enrollment);
        $this->assertSame($matched->id, $enrollment->pathItems()->sole()->lesson_id);
        $student->skills()->updateExistingPivot($skills[0]->id, ['mastery_score' => 1]);
        $planner->generate($enrollment);
        $this->assertSame(2, $enrollment->pathItems()->count());
        $this->assertDatabaseHas('path_items', ['enrollment_id' => $enrollment->id, 'lesson_id' => Lesson::where('skill_id', $skills[1]->id)->first()->id]);
    }

    public function test_enrollment_history_is_owner_scoped_and_catalog_preview_uses_sequence(): void
    {
        [$student, , $path, $skills, $enrollment] = $this->curriculum(2);
        $skills[0]->update(['name' => 'Z first']);
        $skills[1]->update(['name' => 'A second']);
        $this->getJson('/api/catalog/paths/'.$path->slug)->assertOk()->assertJsonPath('preview_skills.0.name', 'Z first');
        $this->actingAs($student)->getJson('/api/student/paths?enrollment_id='.$enrollment->id)->assertOk()
            ->assertJsonPath('focus_enrollment_id', $enrollment->id)->assertJsonPath('roadmap.0.id', $skills[0]->id);
        $this->actingAs(User::factory()->create())->getJson('/api/student/paths?enrollment_id='.$enrollment->id)->assertNotFound();
    }

    public function test_new_parent_references_are_rejected_without_remapping_existing_content(): void
    {
        [, $teacher, $path, $skills] = $this->curriculum();
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->postJson('/api/admin/skills', ['name' => 'Unsafe child', 'parent_id' => $skills[0]->id, 'icon_mode' => 'keep'])
            ->assertUnprocessable()->assertJsonValidationErrors('parent_id');
        $parent = Skill::create(['name' => 'Category', 'slug' => 'category']);
        Skill::create(['name' => 'Leaf', 'slug' => 'leaf', 'parent_id' => $parent->id]);
        $payload = ['title' => 'Invalid parent lesson', 'skill_id' => $parent->id, 'instructor_id' => $teacher->id, 'status' => 'draft'];
        $this->postJson('/api/admin/lessons', $payload)->assertUnprocessable()->assertJsonValidationErrors('skill_id');
        $this->assertDatabaseCount('lessons', 1);
        $this->postJson('/api/admin/paths', ['title' => 'Parent curriculum', 'career_goal_id' => $path->career_goal_id,
            'is_active' => true, 'skills' => [['id' => $parent->id, 'target_mastery' => 0.8, 'importance_score' => 1]]])
            ->assertUnprocessable()->assertJsonValidationErrors('skills');
    }

    public function test_prepared_api_journey_reaches_human_idea_approval_without_claiming_completion(): void
    {
        [$student, $teacher, $path, $skills, $enrollment] = $this->curriculum();
        [$placement, , $wrong] = $this->quiz($path, $skills);
        [$checkpoint, $correct] = $this->quiz($path, $skills, false);
        $this->actingAs($student)->putJson('/api/student/paths/'.$path->slug)->assertNoContent();
        $this->getJson('/api/student/journey')->assertOk()->assertJsonPath('journey.step', 'placement');
        $this->assertDatabaseCount('path_items', 0);
        $id = $this->postJson('/api/student/assessments/'.$placement->id.'/attempts')->assertCreated()->json('id');
        $this->postJson('/api/student/assessment-attempts/'.$id.'/submit', ['answers' => $wrong])->assertOk()->assertJsonPath('skill_changes.0.previous', null);
        $this->getJson('/api/student/journey')->assertOk()->assertJsonPath('journey.step', 'learning');
        $lesson = $enrollment->pathItems()->sole()->lesson;
        $this->getJson('/api/student/lessons/'.$lesson->id)->assertOk();
        $this->putJson('/api/student/lessons/'.$lesson->id.'/progress', ['position_seconds' => 5, 'completed' => true])->assertNoContent();
        $this->getJson('/api/student/journey')->assertOk()->assertJsonPath('journey.step', 'checkpoint');
        for ($i = 0; $i < 5; $i++) {
            $this->travel(1)->minutes();
            $attempt = $this->postJson('/api/student/assessments/'.$checkpoint->id.'/attempts')->assertCreated()->json('id');
            $this->postJson('/api/student/assessment-attempts/'.$attempt.'/submit', ['answers' => $correct])->assertOk();
        }
        $this->getJson('/api/student/journey')->assertOk()->assertJsonPath('journey.step', 'project');
        $project = $this->postJson('/api/student/project-proposals', ['title' => 'Study planner', 'description' => 'A study planner showing clear semantic page structure.', 'enrollment_id' => $enrollment->id])->assertCreated()->json('id');
        $path->instructors()->attach($teacher->id);
        $this->actingAs($teacher)->putJson('/api/instructor/projects/'.$project, ['status' => 'approved', 'feedback' => 'The idea describes the intended learning outcome clearly.', 'proposal_revision' => 1])->assertOk();
        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('project.status', 'approved')
            ->assertJsonPath('completion.complete', false)->assertJsonPath('completion.policy_approved', false);
    }
}
