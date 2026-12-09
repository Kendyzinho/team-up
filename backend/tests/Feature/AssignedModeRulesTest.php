<?php

namespace Tests\Feature;

use App\Models\Group;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** En formación asignada solo el docente (o el admin) cambia los grupos. */
class AssignedModeRulesTest extends TestCase
{
    use RefreshDatabase;

    private Section $section;

    private Group $group;

    private User $leader;

    private User $member;

    protected function setUp(): void
    {
        parent::setUp();
        $this->section = Section::factory()->create(['group_mode' => 'assigned']);
        [$this->leader, $this->member] = User::factory()->student()->count(2)->create()->all();
        $this->section->students()->attach([$this->leader->id, $this->member->id]);
        $this->group = Group::factory()->create(['section_id' => $this->section->id, 'leader_id' => $this->leader->id]);
        $this->group->members()->create(['user_id' => $this->leader->id, 'role' => 'leader']);
        $this->group->members()->create(['user_id' => $this->member->id, 'role' => 'member']);
    }

    public function test_el_alumno_no_sale_del_grupo(): void
    {
        $this->actingAs($this->member)->postJson("/api/groups/{$this->group->id}/leave")
            ->assertStatus(422)->assertJsonValidationErrors('group');

        $this->assertDatabaseHas('group_members', ['group_id' => $this->group->id, 'user_id' => $this->member->id]);
    }

    public function test_el_lider_no_saca_integrantes_ni_elimina_el_grupo(): void
    {
        $this->actingAs($this->leader)->deleteJson("/api/groups/{$this->group->id}/members/{$this->member->id}")->assertStatus(422);
        $this->actingAs($this->leader)->deleteJson("/api/groups/{$this->group->id}")->assertStatus(422);

        $this->assertModelExists($this->group);
        $this->assertSame(2, $this->group->members()->count());
    }

    public function test_en_formacion_libre_el_alumno_si_puede_salir(): void
    {
        $this->section->update(['group_mode' => 'free']);

        $this->actingAs($this->member)->postJson("/api/groups/{$this->group->id}/leave")->assertOk();
    }

    public function test_el_admin_si_puede_eliminar_en_formacion_asignada(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->deleteJson("/api/groups/{$this->group->id}")->assertOk();

        $this->assertModelMissing($this->group);
    }
}
