<?php
namespace Tests\Feature;
use App\Models\User;
use App\Notifications\LearningUpdate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class LearningPreferencesTest extends TestCase
{
    use RefreshDatabase;
    public function test_preferences_belong_to_current_user_and_control_learning_updates(): void
    {
        $student = User::factory()->create();
        $this->actingAs($student)->putJson('/api/learning-preferences', ['minutes' => 45, 'notifications' => false, 'user_id' => 999])->assertOk();
        $this->getJson('/api/learning-preferences')->assertExactJson(['minutes' => 45, 'notifications' => false]);
        $student->refresh()->notify(new LearningUpdate('Practice', 'A lesson is ready.'));
        $this->assertDatabaseCount('notifications', 0);
        $this->actingAs(User::factory()->create())->getJson('/api/learning-preferences')->assertExactJson(['minutes' => 30, 'notifications' => true]);
        $this->putJson('/api/learning-preferences', ['minutes' => -1, 'notifications' => true])->assertUnprocessable();
    }
}
