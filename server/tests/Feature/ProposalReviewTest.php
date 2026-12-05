<?php

namespace Tests\Feature;

use App\Jobs\ReviewProjectProposalJob;
use App\Models\CareerGoal;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class ProposalReviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_review_is_evidenced_queued_and_cannot_overwrite_newer_proposals_or_instructor_decisions(): void
    {
        Queue::fake();
        Http::preventStrayRequests();
        config(['ai.token' => 'test-token']);
        $student = User::factory()->create();
        $goal = CareerGoal::create(['name' => 'Frontend', 'slug' => 'frontend']);
        $path = $goal->paths()->create(['title' => 'Web', 'slug' => 'web']);
        $skill = Skill::create(['name' => 'Semantic HTML', 'slug' => 'html']);
        $missing = Skill::create(['name' => 'API integration', 'slug' => 'api']);
        $path->skills()->attach([$skill->id => ['is_required' => true], $missing->id => ['is_required' => true]]);
        config(['learning.project_outcomes.'.$path->id => [$skill->id, $missing->id]]);
        $enrollment = $student->enrollments()->create(['path_id' => $path->id, 'status' => 'active']);
        $payload = ['title' => 'Accessible planner', 'description' => 'I will build a planner with labelled forms and clear HTML headings.'];
        $id = $this->actingAs($student)->postJson('/api/student/project-proposals', $payload)->assertCreated()->assertJsonPath('ai_review_status', 'queued')->json('id');
        Queue::assertPushed(ReviewProjectProposalJob::class);
        $review = ['summary' => 'The idea describes accessible HTML forms.', 'evidence' => [['skill_id' => $skill->id, 'proposal_quote' => 'labelled forms']], 'improvements' => ['Describe a real API request.'], 'milestones' => ['Create the HTML form.']];
        Http::fake(['*/internal/v1/proposals/review' => Http::response($review)]);
        $project = $enrollment->project()->first();
        $project->update(['status' => 'needs_changes', 'ai_feedback' => 'Instructor feedback stays separate.']);
        (new ReviewProjectProposalJob($id, 1))->handle();
        $project->refresh();
        $this->assertSame('completed', $project->ai_review_status);
        $this->assertSame('needs_changes', $project->status);
        $this->assertSame('Instructor feedback stays separate.', $project->ai_feedback);
        $this->assertSame([$missing->id], array_column($project->ai_review['missing_skills'], 'id'));
        $this->assertDatabaseCount('notifications', 1);
        (new ReviewProjectProposalJob($id, 1))->handle();
        Http::assertSentCount(1);
        $this->postJson('/api/student/project-proposals', $payload + ['proposal_revision' => 1])->assertOk()->assertJsonPath('proposal_revision', 2);
        (new ReviewProjectProposalJob($id, 1))->handle();
        Http::assertSentCount(1);
        $this->assertNull($project->fresh()->ai_review);
        $this->assertSame('queued', $project->fresh()->ai_review_status);
    }
}
