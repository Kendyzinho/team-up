<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Group;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    private function groupLedBy(User $leader, Section $section): Group
    {
        $group = Group::factory()->create(['section_id' => $section->id, 'leader_id' => $leader->id]);
        $group->members()->create(['user_id' => $leader->id, 'role' => 'leader']);

        return $group;
    }

    public function test_inicio_del_alumno_muestra_ramos_postulaciones_y_perfil(): void
    {
        $leader = User::factory()->student()->create();
        $withGroup = Section::factory()->create(['group_mode' => 'free']);
        $assigned = Section::factory()->create(['group_mode' => 'assigned']);
        $old = Section::factory()->create(['is_active' => false]);
        foreach ([$withGroup, $assigned, $old] as $s) {
            $s->students()->attach($leader);
        }
        $group = $this->groupLedBy($leader, $withGroup);

        $applicant = User::factory()->student()->create(['name' => 'Rocío Navarro']);
        Application::create(['group_id' => $group->id, 'user_id' => $applicant->id, 'status' => 'pending']);

        $response = $this->actingAs($leader)->getJson('/api/dashboard/student')->assertOk();

        $sections = collect($response->json('data.sections'));
        $this->assertCount(2, $sections, 'solo las secciones activas');
        $mine = $sections->firstWhere('id', $withGroup->id);
        $this->assertSame($group->id, $mine['group']['id']);
        $this->assertTrue($mine['group']['is_leader']);
        $this->assertNull($sections->firstWhere('id', $assigned->id)['group']);
        $this->assertSame('assigned', $sections->firstWhere('id', $assigned->id)['group_mode']);

        $response->assertJsonPath('data.received_applications.0.applicant', 'Rocío Navarro')
            ->assertJsonPath('data.pending_sent', 0)
            ->assertJsonPath('data.profile_missing', ['habilidades', 'rol preferido']);
    }

    public function test_inicio_del_admin_cuenta_alumnos_con_grupo_por_seccion(): void
    {
        $admin = User::factory()->admin()->create();
        $section = Section::factory()->create();
        $a = User::factory()->student()->create();
        $b = User::factory()->student()->create();
        $section->students()->attach([$a->id, $b->id]);
        $this->groupLedBy($a, $section);

        $response = $this->actingAs($admin)->getJson('/api/dashboard/admin')->assertOk();

        $row = collect($response->json('data.sections'))->firstWhere('id', $section->id);
        $this->assertSame(2, $row['students_count']);
        $this->assertSame(1, $row['groups_count']);
        $this->assertSame(1, $row['students_with_group']);
        $this->assertGreaterThanOrEqual(2, $response->json('data.students'));
    }

    public function test_cada_rol_solo_ve_su_inicio(): void
    {
        $this->actingAs(User::factory()->student()->create())->getJson('/api/dashboard/admin')->assertForbidden();
        $this->actingAs(User::factory()->teacher()->create())->getJson('/api/dashboard/student')->assertForbidden();
    }

    public function test_la_nomina_incluye_a_los_alumnos_sin_grupo(): void
    {
        $teacher = User::factory()->teacher()->create();
        $section = Section::factory()->create(['teacher_id' => $teacher->id]);
        $leader = User::factory()->student()->create(['name' => 'Con Grupo']);
        $alone = User::factory()->student()->create(['name' => 'Sin Compañeros']);
        $section->students()->attach([$leader->id, $alone->id]);
        $this->groupLedBy($leader, $section);

        $csv = $this->actingAs($teacher)->get("/api/teacher/sections/{$section->id}/export")->assertOk()->streamedContent();

        $this->assertStringContainsString('Con Grupo', $csv);
        $this->assertMatchesRegularExpression('/"Sin grupo",.*"Sin Compañeros"/u', $csv);
    }
}
