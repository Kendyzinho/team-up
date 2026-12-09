<?php

namespace Tests\Feature;

use App\Models\CoevaluationRound;
use App\Models\Group;
use App\Models\PeerEvaluation;
use App\Models\Section;
use App\Models\User;
use App\Notifications\CoevaluationOpened;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class CoevaluationTest extends TestCase
{
    use RefreshDatabase;

    private Section $section;

    private User $teacher;

    private Group $group;

    /** @var array<int, User> */
    private array $members;

    protected function setUp(): void
    {
        parent::setUp();
        $this->teacher = User::factory()->teacher()->create();
        $this->section = Section::factory()->create(['teacher_id' => $this->teacher->id]);
        $this->members = User::factory()->student()->count(3)->create()->all();
        $this->section->students()->attach(collect($this->members)->pluck('id'));
        $this->group = Group::factory()->create(['section_id' => $this->section->id, 'leader_id' => $this->members[0]->id]);
        foreach ($this->members as $i => $m) {
            $this->group->members()->create(['user_id' => $m->id, 'role' => $i === 0 ? 'leader' : 'member']);
        }
    }

    private function openRound(): CoevaluationRound
    {
        $this->actingAs($this->teacher)
            ->postJson("/api/teacher/sections/{$this->section->id}/coevaluations", ['days' => 7])
            ->assertCreated();

        return CoevaluationRound::firstOrFail();
    }

    private function evaluate(User $from, User $to, array $scores = [4, 4, 4], ?string $comment = null)
    {
        $round = CoevaluationRound::firstOrFail();

        return $this->actingAs($from)->postJson("/api/coevaluations/{$round->id}/evaluations", [
            'evaluated_id' => $to->id,
            'contribution' => $scores[0],
            'deadlines' => $scores[1],
            'communication' => $scores[2],
            'comment' => $comment,
        ]);
    }

    public function test_docente_abre_y_avisa_a_los_alumnos_con_grupo(): void
    {
        Notification::fake();

        $this->openRound();

        Notification::assertSentTo($this->members, CoevaluationOpened::class);
    }

    public function test_no_se_abren_dos_rondas_a_la_vez(): void
    {
        $this->openRound();

        $this->actingAs($this->teacher)
            ->postJson("/api/teacher/sections/{$this->section->id}/coevaluations", ['days' => 7])
            ->assertStatus(409);
    }

    public function test_no_se_abre_en_seccion_inactiva(): void
    {
        $this->section->update(['is_active' => false]);

        $this->actingAs($this->teacher)
            ->postJson("/api/teacher/sections/{$this->section->id}/coevaluations", ['days' => 7])
            ->assertStatus(409);
    }

    public function test_otro_docente_no_puede_abrir(): void
    {
        $other = User::factory()->teacher()->create();

        $this->actingAs($other)
            ->postJson("/api/teacher/sections/{$this->section->id}/coevaluations", ['days' => 7])
            ->assertForbidden();
    }

    public function test_alumno_ve_sus_compañeros_pendientes(): void
    {
        $this->openRound();

        $this->actingAs($this->members[0])->getJson('/api/my/coevaluations')
            ->assertOk()
            ->assertJsonCount(2, 'data.0.pending');
    }

    public function test_alumno_evalua_a_un_compañero(): void
    {
        $this->openRound();

        $this->evaluate($this->members[0], $this->members[1])->assertCreated();

        $this->actingAs($this->members[0])->getJson('/api/my/coevaluations')
            ->assertJsonCount(1, 'data.0.pending');
    }

    public function test_nota_baja_exige_comentario(): void
    {
        $this->openRound();

        $this->evaluate($this->members[0], $this->members[1], [2, 4, 4])
            ->assertStatus(422)->assertJsonValidationErrors('comment');

        $this->evaluate($this->members[0], $this->members[1], [2, 4, 4], 'No entregó su parte a tiempo.')
            ->assertCreated();
    }

    public function test_no_se_evalua_a_si_mismo_ni_dos_veces_ni_a_otro_grupo(): void
    {
        $this->openRound();
        $outsider = User::factory()->student()->create();
        $this->section->students()->attach($outsider);

        $this->evaluate($this->members[0], $this->members[0])->assertStatus(422);
        $this->evaluate($this->members[0], $outsider)->assertStatus(422);
        $this->evaluate($this->members[0], $this->members[1])->assertCreated();
        $this->evaluate($this->members[0], $this->members[1])->assertStatus(422);
    }

    public function test_ronda_cerrada_no_acepta_evaluaciones(): void
    {
        $round = $this->openRound();
        $this->actingAs($this->teacher)->postJson("/api/teacher/coevaluations/{$round->id}/close")->assertOk();

        $this->evaluate($this->members[0], $this->members[1])->assertStatus(422);
    }

    public function test_docente_ve_resultados_con_alerta_y_puede_anular(): void
    {
        $round = $this->openRound();
        $extra = User::factory()->student()->count(2)->create();
        $this->section->students()->attach($extra->pluck('id'));
        foreach ($extra as $u) {
            $this->group->members()->create(['user_id' => $u->id, 'role' => 'member']);
        }
        $this->evaluate($this->members[1], $this->members[0], [5, 5, 5]);
        $this->evaluate($extra[0], $this->members[0], [5, 5, 5]);
        $this->evaluate($extra[1], $this->members[0], [5, 5, 5]);
        $this->evaluate($this->members[2], $this->members[0], [1, 1, 1], 'No hizo nada en todo el semestre.');

        $response = $this->actingAs($this->teacher)->getJson("/api/teacher/coevaluations/{$round->id}")->assertOk();
        $flagged = collect($response->json('data.evaluations'))->firstWhere('evaluator.id', $this->members[2]->id);
        $this->assertContains('discrepancy', $flagged['alerts']);

        $this->actingAs($this->teacher)->postJson("/api/teacher/evaluations/{$flagged['id']}/annul")->assertOk();
        $this->assertNotNull(PeerEvaluation::find($flagged['id'])->annulled_at);
    }

    public function test_alumno_no_ve_los_resultados(): void
    {
        $round = $this->openRound();

        $this->actingAs($this->members[0])->getJson("/api/teacher/coevaluations/{$round->id}")->assertForbidden();
    }

    public function test_guarda_quienes_debian_responder_al_abrirla(): void
    {
        $round = $this->openRound();
        $this->evaluate($this->members[0], $this->members[1])->assertCreated();

        // Después de abrirla, el docente rearma: el grupo se elimina y llega un alumno nuevo.
        $this->group->delete();

        $data = $this->actingAs($this->teacher)->getJson("/api/teacher/coevaluations/{$round->id}")->assertOk()->json('data');
        $participants = collect($data['participants']);

        $this->assertEqualsCanonicalizing(collect($this->members)->pluck('id')->all(), $participants->pluck('id')->all());
        $this->assertSame(2, $participants->first()['expected'], 'en un grupo de 3 a cada uno le tocan 2');
        $this->assertSame($this->group->name, $participants->first()['group']);
    }

    public function test_las_evaluaciones_se_conservan_si_se_elimina_el_grupo(): void
    {
        $round = $this->openRound();
        $this->evaluate($this->members[0], $this->members[1])->assertCreated();
        $name = $this->group->name;

        $this->group->delete();

        $evaluation = PeerEvaluation::firstOrFail();
        $this->assertNull($evaluation->group_id);
        $this->assertSame($name, $evaluation->group_name);

        $data = $this->actingAs($this->teacher)->getJson("/api/teacher/coevaluations/{$round->id}")->assertOk()->json('data');
        $this->assertSame($name, $data['evaluations'][0]['group'], 'el resultado sigue mostrando el grupo');
    }

    public function test_la_lista_resume_quienes_completaron(): void
    {
        $this->openRound();
        // El 0 evalúa a sus dos compañeros (completa); el 1 solo a uno.
        $this->evaluate($this->members[0], $this->members[1])->assertCreated();
        $this->evaluate($this->members[0], $this->members[2])->assertCreated();
        $this->evaluate($this->members[1], $this->members[0])->assertCreated();

        $this->actingAs($this->teacher)->getJson("/api/teacher/sections/{$this->section->id}/coevaluations")
            ->assertOk()
            ->assertJsonPath('data.0.participants_count', 3)
            ->assertJsonPath('data.0.answered_count', 1);
    }

    public function test_una_coevaluacion_antigua_sin_foto_se_reconstruye_con_sus_evaluaciones(): void
    {
        $round = CoevaluationRound::create(['section_id' => $this->section->id, 'closes_at' => now()->subDay(), 'closed_at' => now()->subDay()]);
        PeerEvaluation::create([
            'round_id' => $round->id, 'group_id' => $this->group->id, 'group_name' => $this->group->name,
            'evaluator_id' => $this->members[0]->id, 'evaluated_id' => $this->members[1]->id,
            'contribution' => 4, 'deadlines' => 4, 'communication' => 4,
        ]);

        $participants = collect($round->participantRows());

        $this->assertEqualsCanonicalizing([$this->members[0]->id, $this->members[1]->id], $participants->pluck('user_id')->all());
    }
}
