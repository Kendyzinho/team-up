<?php

namespace Tests\Feature;

use App\Models\CoevaluationRound;
use App\Models\Group;
use App\Models\Section;
use App\Models\User;
use App\Notifications\GroupAssigned;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Tablero de grupos: el docente guarda un borrador completo de una vez. */
class BoardTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private Section $section;

    /** @var Collection<int, User> */
    private Collection $students;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->teacher = User::factory()->teacher()->create();
        $this->section = Section::factory()->create(['teacher_id' => $this->teacher->id, 'group_mode' => 'assigned']);
        $this->students = User::factory()->student()->count(6)->create();
        $this->section->students()->attach($this->students->pluck('id'));
    }

    private function group(string $name, array $members): Group
    {
        $group = Group::factory()->create([
            'section_id' => $this->section->id, 'name' => $name, 'leader_id' => $members[0]->id, 'max_members' => 4,
        ]);
        foreach ($members as $i => $m) {
            $group->members()->create(['user_id' => $m->id, 'role' => $i === 0 ? 'leader' : 'member']);
        }

        return $group;
    }

    private function board(): array
    {
        return $this->actingAs($this->teacher)->getJson("/api/teacher/sections/{$this->section->id}/board")->assertOk()->json('data');
    }

    private function save(array $board)
    {
        return $this->actingAs($this->teacher)->putJson("/api/teacher/sections/{$this->section->id}/board", $board);
    }

    public function test_muestra_los_grupos_con_sus_integrantes_y_una_version(): void
    {
        [$a, $b] = [$this->students[0], $this->students[1]];
        $this->group('Alfa', [$a, $b]);

        $board = $this->board();

        $this->assertNotEmpty($board['version']);
        $this->assertNull($board['open_round_closes_at']);
        $this->assertSame('Alfa', $board['groups'][0]['name']);
        $this->assertEqualsCanonicalizing([$a->id, $b->id], $board['groups'][0]['member_ids']);
    }

    public function test_guarda_el_borrador_y_avisa_solo_a_quienes_cambiaron_de_grupo(): void
    {
        [$a, $b, $c, $d] = $this->students->take(4)->all();
        $alfa = $this->group('Alfa', [$a, $b, $c]);
        $beta = $this->group('Beta', [$d]);
        $board = $this->board();

        // C pasa de Alfa a un grupo nuevo; Beta se disuelve (D queda sin grupo); A y B siguen igual.
        $this->save([
            'version' => $board['version'],
            'groups' => [
                ['id' => $alfa->id, 'name' => 'Alfa', 'max_members' => 4, 'leader_id' => $a->id, 'description' => null, 'member_ids' => [$a->id, $b->id]],
                ['id' => null, 'name' => 'Gamma', 'max_members' => 3, 'leader_id' => null, 'description' => null, 'member_ids' => [$c->id]],
            ],
        ])->assertOk();

        $this->assertModelMissing($beta);
        $gamma = Group::where('name', 'Gamma')->firstOrFail();
        $this->assertSame([$c->id], $gamma->members()->pluck('user_id')->all());
        $this->assertSame($c->id, $gamma->leader_id, 'sin líder elegido, el sistema elige uno');
        $this->assertSame('closed', $gamma->status, 'en formación asignada nace cerrado');

        Notification::assertSentTo($c, GroupAssigned::class);
        Notification::assertSentTo($d, GroupAssigned::class, fn ($n) => $n->group === null);
        Notification::assertNotSentTo([$a, $b], GroupAssigned::class);
    }

    public function test_el_lider_automatico_prefiere_a_quien_quiere_coordinar(): void
    {
        [$a, $b] = [$this->students[0], $this->students[1]];
        $b->profile()->create(['preferred_role' => 'lead']);

        $this->save([
            'version' => $this->board()['version'],
            'groups' => [['id' => null, 'name' => 'Nuevo', 'max_members' => 4, 'leader_id' => null, 'description' => null, 'member_ids' => [$a->id, $b->id]]],
        ])->assertOk();

        $this->assertSame($b->id, Group::where('name', 'Nuevo')->value('leader_id'));
    }

    public function test_en_formacion_libre_los_grupos_nuevos_nacen_abiertos(): void
    {
        $this->section->update(['group_mode' => 'free']);

        $this->save([
            'version' => $this->board()['version'],
            'groups' => [['id' => null, 'name' => 'Libre', 'max_members' => 4, 'leader_id' => null, 'description' => null, 'member_ids' => [$this->students[0]->id, $this->students[1]->id]]],
        ])->assertOk();

        $this->assertSame('open', Group::where('name', 'Libre')->value('status'));
    }

    public function test_rechaza_guardar_si_los_grupos_cambiaron_mientras_se_editaba(): void
    {
        $board = $this->board();
        // Mientras tanto, otro cambio (por ejemplo, un alumno arma un grupo).
        $this->group('Ajeno', [$this->students[5]]);

        $this->save([
            'version' => $board['version'],
            'groups' => [['id' => null, 'name' => 'Mío', 'max_members' => 4, 'leader_id' => null, 'description' => null, 'member_ids' => [$this->students[0]->id]]],
        ])->assertStatus(409);

        $this->assertDatabaseMissing('groups', ['name' => 'Mío']);
        $this->assertDatabaseHas('groups', ['name' => 'Ajeno']);
    }

    public function test_valida_alumnos_repetidos_cupo_inscripcion_y_nombres(): void
    {
        $version = $this->board()['version'];
        [$a, $b, $c] = $this->students->take(3)->all();
        $outsider = User::factory()->student()->create();
        $draft = fn (array $groups) => ['version' => $version, 'groups' => $groups];
        $g = fn (string $name, int $max, array $ids) => ['id' => null, 'name' => $name, 'max_members' => $max, 'leader_id' => null, 'description' => null, 'member_ids' => $ids];

        $this->save($draft([$g('Uno', 4, [$a->id]), $g('Dos', 4, [$a->id])]))->assertStatus(422);
        $this->save($draft([$g('Uno', 2, [$a->id, $b->id, $c->id])]))->assertStatus(422);
        $this->save($draft([$g('Uno', 4, [$outsider->id])]))->assertStatus(422);
        $this->save($draft([$g('Uno', 4, [$a->id]), $g('uno', 4, [$b->id])]))->assertStatus(422);

        $this->assertSame(0, Group::count());
    }

    public function test_solo_el_docente_de_la_seccion_y_solo_si_esta_activa(): void
    {
        $other = User::factory()->teacher()->create();
        $this->actingAs($other)->getJson("/api/teacher/sections/{$this->section->id}/board")->assertForbidden();

        $version = $this->board()['version'];
        $this->section->update(['is_active' => false]);
        $this->save(['version' => $version, 'groups' => []])->assertStatus(409);
    }

    public function test_avisa_si_hay_una_coevaluacion_abierta(): void
    {
        CoevaluationRound::create(['section_id' => $this->section->id, 'closes_at' => now()->addDays(3)]);

        $this->assertNotNull($this->board()['open_round_closes_at']);
    }
}
