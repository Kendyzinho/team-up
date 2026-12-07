<?php

namespace Tests\Feature;

use App\Models\Group;
use App\Models\Section;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClassmatesTest extends TestCase
{
    use RefreshDatabase;

    private function enrolledStudent(Section $section, array $profile = []): User
    {
        $user = User::factory()->student()->create();
        $section->students()->attach($user);
        $user->profile()->create(array_merge([
            'preferred_role' => 'dev',
            'availability' => ['lun' => ['m']],
            'goal' => 'grade',
            'bio' => 'Texto privado',
        ], $profile));

        return $user;
    }

    public function test_muestra_inscritos_sin_grupo_sin_datos_privados(): void
    {
        $section = Section::factory()->create();
        $me = $this->enrolledStudent($section);
        $free = $this->enrolledStudent($section);
        $withGroup = $this->enrolledStudent($section);
        $group = Group::factory()->create(['section_id' => $section->id, 'leader_id' => $withGroup->id]);
        $group->members()->create(['user_id' => $withGroup->id, 'role' => 'leader']);

        $response = $this->actingAs($me)->getJson("/api/sections/{$section->id}/classmates")->assertOk();

        $response->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $free->id);
        $item = $response->json('data.0');
        $this->assertSame(['id', 'name', 'skills', 'preferred_role', 'past_projects'], array_keys($item));
        $this->assertStringNotContainsString('Texto privado', $response->getContent());
    }

    public function test_incluye_proyectos_anteriores(): void
    {
        $section = Section::factory()->create();
        $me = $this->enrolledStudent($section);
        $other = $this->enrolledStudent($section);
        $past = Group::factory()->create(['name' => 'Equipo Viejo', 'leader_id' => $other->id, 'status' => 'closed']);
        $past->members()->create(['user_id' => $other->id, 'role' => 'leader']);

        $this->actingAs($me)->getJson("/api/sections/{$section->id}/classmates")
            ->assertJsonPath('data.0.past_projects.0.group', 'Equipo Viejo');
    }

    public function test_filtra_por_habilidad_y_rol(): void
    {
        $section = Section::factory()->create();
        $me = $this->enrolledStudent($section);
        $tester = $this->enrolledStudent($section, ['preferred_role' => 'testing']);
        $this->enrolledStudent($section, ['preferred_role' => 'design']);
        $skill = Skill::create(['name' => 'Testing']);
        $tester->skills()->attach($skill);

        $this->actingAs($me)->getJson("/api/sections/{$section->id}/classmates?skill={$skill->id}")
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $tester->id);

        $this->actingAs($me)->getJson("/api/sections/{$section->id}/classmates?role=testing")
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $tester->id);
    }

    public function test_no_inscrito_recibe_403(): void
    {
        $section = Section::factory()->create();
        $outsider = User::factory()->student()->create();

        $this->actingAs($outsider)->getJson("/api/sections/{$section->id}/classmates")->assertForbidden();
    }

    public function test_modo_asignado_devuelve_409(): void
    {
        $section = Section::factory()->assigned()->create();
        $me = $this->enrolledStudent($section);

        $this->actingAs($me)->getJson("/api/sections/{$section->id}/classmates")->assertStatus(409);
    }
}
