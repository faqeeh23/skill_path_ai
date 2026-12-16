<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SessionTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_check_session_but_cannot_access_protected_user_route(): void
    {
        $this->getJson('/api/session')->assertOk()->assertExactJson(['user' => null]);
        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_session_returns_the_signed_in_active_user(): void
    {
        $user = User::factory()->create(['is_active' => true]);

        $this->actingAs($user, 'web')->getJson('/api/session')
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonMissingPath('user.password_hash');
    }

    public function test_inactive_account_cannot_read_session_user(): void
    {
        $user = User::factory()->create(['is_active' => false]);

        $this->actingAs($user, 'web')->getJson('/api/session')->assertForbidden();
    }
}
