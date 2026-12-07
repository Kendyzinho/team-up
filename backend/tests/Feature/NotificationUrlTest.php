<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Group;
use App\Models\User;
use App\Notifications\ApplicationReceived;
use App\Notifications\ApplicationStatusChanged;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationUrlTest extends TestCase
{
    use RefreshDatabase;

    public function test_cada_aviso_lleva_a_donde_se_actua(): void
    {
        $leader = User::factory()->student()->create();
        $applicant = User::factory()->student()->create();
        $group = Group::factory()->create(['leader_id' => $leader->id]);
        $application = Application::create(['group_id' => $group->id, 'user_id' => $applicant->id, 'status' => Application::STATUS_ACCEPTED]);

        $leader->notify(new ApplicationReceived($application));
        $applicant->notify(new ApplicationStatusChanged($application));

        $this->actingAs($leader)->getJson('/api/notifications')
            ->assertJsonPath('data.0.data.url', "/app/groups/{$group->id}?tab=applications");
        $this->actingAs($applicant)->getJson('/api/notifications')
            ->assertJsonPath('data.0.data.url', "/app/groups/{$group->id}");
    }
}
