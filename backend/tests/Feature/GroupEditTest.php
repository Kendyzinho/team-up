<?php

namespace Tests\Feature;

use App\Models\Group;
use App\Models\Section;
use App\Models\User;
use App\Notifications\GroupAssigned;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class GroupEditTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private Section $section;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->teacher = User::factory()->teacher()->create();
        $this->section = Section::factory()->create(['teacher_id' => $this->teacher->id]);
    }

    private function student(): User
    {
        $u = User::factory()->student()->create();
        $this->section->students()->attach($u);

        return $u;
    }

    private function group(array $members, int $max = 5): Group
    {
        $group = Group::factory()->create(['section_id' => $this->section->id, 'leader_id' => $members[0]->id, 'max_members' => $max]);
        foreach ($members as $i => $m) {
            $group->members()->create(['user_id' => $m->id, 'role' => $i === 0 ? 'leader' : 'member', 'joined_at' => now()->addMinutes($i)]);
        }

        return $group;
    }

    public function test_agrega_un_alumno_sin_grupo(): void
    {
        $group = $this->group([$this->student()]);
        $new = $this->student();

        $this->actingAs($this->teacher)->postJson("/api/teacher/groups/{$group->id}/members", ['user_id' => $new->id])->assertOk();

        $this->assertTrue($group->members()->where('user_id', $new->id)->exists());
        Notification::assertSentTo($new, GroupAssigned::class);
    }

    public function test_no_agrega_si_no_hay_cupo_o_ya_tiene_grupo_o_no_esta_inscrito(): void
    {
        $a = $this->student();
        $full = $this->group([$a, $this->student()], max: 2);
        $other = $this->group([$this->student()]);
        $outsider = User::factory()->student()->create();

        $this->actingAs($this->teacher)->postJson("/api/teacher/groups/{$full->id}/members", ['user_id' => $this->student()->id])->assertStatus(422);
        $this->actingAs($this->teacher)->postJson("/api/teacher/groups/{$other->id}/members", ['user_id' => $a->id])->assertStatus(422);
        $this->actingAs($this->teacher)->postJson("/api/teacher/groups/{$other->id}/members", ['user_id' => $outsider->id])->assertStatus(422);
    }

    public function test_mueve_al_lider_y_el_grupo_de_origen_hereda_lider(): void
    {
        [$leader, $second] = [$this->student(), $this->student()];
        $from = $this->group([$leader, $second]);
        $to = $this->group([$this->student()]);

        $this->actingAs($this->teacher)
            ->patchJson("/api/teacher/groups/{$from->id}/members/{$leader->id}/move", ['to_group_id' => $to->id])
            ->assertOk();

        $this->assertTrue($to->members()->where('user_id', $leader->id)->where('role', 'member')->exists());
        $this->assertSame($second->id, $from->fresh()->leader_id);
        $this->assertSame('leader', $from->members()->where('user_id', $second->id)->value('role'));
    }

    public function test_saca_a_un_alumno(): void
    {
        [$a, $b] = [$this->student(), $this->student()];
        $group = $this->group([$a, $b]);

        $this->actingAs($this->teacher)->deleteJson("/api/teacher/groups/{$group->id}/members/{$b->id}")->assertOk();

        $this->assertFalse($group->members()->where('user_id', $b->id)->exists());
    }

    public function test_cambia_el_lider(): void
    {
        [$a, $b] = [$this->student(), $this->student()];
        $group = $this->group([$a, $b]);

        $this->actingAs($this->teacher)->patchJson("/api/teacher/groups/{$group->id}/leader", ['user_id' => $b->id])->assertOk();

        $this->assertSame($b->id, $group->fresh()->leader_id);
        $this->assertSame('member', $group->members()->where('user_id', $a->id)->value('role'));
    }

    public function test_otro_docente_no_puede_editar(): void
    {
        $group = $this->group([$this->student()]);
        $intruder = User::factory()->teacher()->create();

        $this->actingAs($intruder)->postJson("/api/teacher/groups/{$group->id}/members", ['user_id' => $this->student()->id])->assertForbidden();
    }

    public function test_docente_crea_grupo_con_alumnos_seleccionados(): void
    {
        $this->section->update(['group_mode' => 'assigned']);
        [$a, $b] = [$this->student(), $this->student()];

        $this->actingAs($this->teacher)->postJson("/api/teacher/sections/{$this->section->id}/groups", [
            'max_members' => 4, 'member_ids' => [$a->id, $b->id], 'leader_id' => $b->id,
        ])->assertCreated();

        $group = Group::where('section_id', $this->section->id)->firstOrFail();
        $this->assertSame('Grupo 1', $group->name);
        $this->assertSame($b->id, $group->leader_id);
        $this->assertSame('closed', $group->status, 'en formación asignada nace cerrado');
        $this->assertEqualsCanonicalizing([$a->id, $b->id], $group->members()->pluck('user_id')->all());
        Notification::assertSentTo([$a, $b], GroupAssigned::class);
    }

    public function test_docente_crea_grupo_vacio_con_nombre(): void
    {
        $this->actingAs($this->teacher)->postJson("/api/teacher/sections/{$this->section->id}/groups", [
            'name' => 'Los Primeros', 'max_members' => 5,
        ])->assertCreated();

        $group = Group::where('name', 'Los Primeros')->firstOrFail();
        $this->assertNull($group->leader_id);
        $this->assertSame('open', $group->status);
    }

    public function test_no_crea_grupo_con_alumno_que_ya_tiene_grupo_ni_sobre_el_cupo(): void
    {
        $a = $this->student();
        $this->group([$a]);
        $url = "/api/teacher/sections/{$this->section->id}/groups";

        $this->actingAs($this->teacher)->postJson($url, ['max_members' => 3, 'member_ids' => [$a->id]])
            ->assertStatus(422)->assertJsonValidationErrors('member_ids');

        $others = [$this->student()->id, $this->student()->id, $this->student()->id];
        $this->actingAs($this->teacher)->postJson($url, ['max_members' => 2, 'member_ids' => $others])
            ->assertStatus(422)->assertJsonValidationErrors('member_ids');
    }

    public function test_otro_docente_no_crea_grupos_en_la_seccion(): void
    {
        $other = User::factory()->teacher()->create();

        $this->actingAs($other)->postJson("/api/teacher/sections/{$this->section->id}/groups", ['max_members' => 3])
            ->assertForbidden();
    }

    public function test_docente_elimina_un_grupo_y_avisa_a_sus_integrantes(): void
    {
        $a = $this->student();
        $group = $this->group([$a]);

        $this->actingAs($this->teacher)->deleteJson("/api/teacher/groups/{$group->id}")->assertOk();

        $this->assertModelMissing($group);
        Notification::assertSentTo($a, GroupAssigned::class, fn ($n) => $n->group === null);
    }
}
