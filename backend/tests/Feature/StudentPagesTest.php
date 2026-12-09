<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Group;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Pantallas del alumno: postulaciones recibidas y ramos que cursa en la malla. */
class StudentPagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_el_lider_ve_las_postulaciones_pendientes_a_su_grupo(): void
    {
        $leader = User::factory()->student()->create();
        $section = Section::factory()->create();
        $group = Group::factory()->create(['section_id' => $section->id, 'leader_id' => $leader->id, 'max_members' => 4]);
        $group->members()->create(['user_id' => $leader->id, 'role' => 'leader']);

        [$pending, $rejected, $other] = User::factory()->student()->count(3)->create()->all();
        Application::create(['group_id' => $group->id, 'user_id' => $pending->id, 'status' => 'pending', 'message' => 'Quiero sumarme.']);
        Application::create(['group_id' => $group->id, 'user_id' => $rejected->id, 'status' => 'rejected']);
        // Pendiente, pero a un grupo que no lidera.
        $foreign = Group::factory()->create(['section_id' => $section->id, 'leader_id' => $other->id]);
        Application::create(['group_id' => $foreign->id, 'user_id' => $pending->id, 'status' => 'pending']);

        $this->actingAs($leader)->getJson('/api/my/applications/received')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.user.name', $pending->name)
            ->assertJsonPath('data.0.message', 'Quiero sumarme.')
            ->assertJsonPath('data.0.group.members_count', 1)
            ->assertJsonPath('data.0.group.max_members', 4);
    }

    public function test_quien_no_lidera_no_recibe_postulaciones(): void
    {
        $this->actingAs(User::factory()->student()->create())->getJson('/api/my/applications/received')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_la_malla_marca_los_ramos_que_cursa_este_semestre(): void
    {
        $approved = Subject::factory()->create(['semester' => 1]);
        $current = Subject::factory()->create(['semester' => 2]);
        $past = Subject::factory()->create(['semester' => 2]);
        $student = User::factory()->student()->create();
        $student->approvedSubjects()->attach($approved, ['period' => '2025-1']);
        Section::factory()->create(['subject_id' => $current->id])->students()->attach($student);
        // Inscrito en una sección que ya no está activa: no cuenta como "cursando".
        Section::factory()->create(['subject_id' => $past->id, 'is_active' => false])->students()->attach($student);

        $subjects = collect($this->actingAs($student)->getJson('/api/my/curriculum')->assertOk()->json('semesters'))
            ->flatMap(fn ($s) => $s['subjects'])
            ->keyBy('id');

        $this->assertTrue($subjects[$approved->id]['approved']);
        $this->assertFalse($subjects[$approved->id]['enrolled']);
        $this->assertTrue($subjects[$current->id]['enrolled']);
        $this->assertFalse($subjects[$past->id]['enrolled']);
    }
}
