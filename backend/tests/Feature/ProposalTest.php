<?php

namespace Tests\Feature;

use App\Models\Group;
use App\Models\GroupProposal;
use App\Models\Section;
use App\Models\User;
use App\Notifications\GroupAssigned;
use App\Services\Ai\AiClient;
use App\Services\Ai\FakeAiClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class ProposalTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private Section $section;

    private Collection $students;

    protected function setUp(): void
    {
        parent::setUp();
        $this->teacher = User::factory()->teacher()->create();
        $this->section = Section::factory()->assigned()->create(['teacher_id' => $this->teacher->id]);
        $this->students = User::factory()->student()->count(7)->create();
        $this->section->students()->attach($this->students->pluck('id'));
        foreach ($this->students as $s) {
            $s->profile()->create(['preferred_role' => 'dev', 'goal' => 'grade', 'availability' => ['lun' => ['m']]]);
        }
    }

    private function propose(int $size = 3)
    {
        return $this->actingAs($this->teacher)
            ->postJson("/api/teacher/sections/{$this->section->id}/proposals", ['group_size' => $size]);
    }

    public function test_crea_propuesta_con_ia(): void
    {
        $response = $this->propose()->assertCreated();

        $response->assertJsonPath('data.source', 'ai')
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonCount(3, 'data.groups');
        $this->assertSame(7, collect($response->json('data.groups'))->sum(fn ($g) => count($g['members'])));
    }

    public function test_el_pedido_a_la_ia_es_anonimo(): void
    {
        $fake = new FakeAiClient;
        $this->app->instance(AiClient::class, $fake);

        $this->propose()->assertCreated();

        foreach ($this->students as $s) {
            $this->assertStringNotContainsString($s->name, $fake->prompts[0]);
            $this->assertStringNotContainsString($s->email, $fake->prompts[0]);
        }
    }

    public function test_si_la_ia_responde_mal_usa_el_respaldo(): void
    {
        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public int $calls = 0;

            public function generateJson(string $prompt, array $schema): array
            {
                $this->calls++;

                return ['groups' => [['members' => ['A1'], 'leader' => 'A1', 'reason' => 'x']]];
            }
        });

        $this->propose()->assertCreated()->assertJsonPath('data.source', 'fallback');
        $this->assertSame(2, app(AiClient::class)->calls);
    }

    public function test_mover_y_confirmar_crea_los_grupos_y_avisa(): void
    {
        Notification::fake();
        $proposal = $this->propose()->json('data');
        $moved = $proposal['groups'][0]['members'][1]['id'];

        $this->actingAs($this->teacher)
            ->patchJson("/api/teacher/proposals/{$proposal['id']}/move", ['user_id' => $moved, 'to_group' => 2])
            ->assertOk()
            ->assertJsonPath('data.groups.2.members.2.id', $moved);

        $this->actingAs($this->teacher)->postJson("/api/teacher/proposals/{$proposal['id']}/confirm")->assertOk();

        $this->assertSame(3, Group::where('section_id', $this->section->id)->count());
        $this->assertTrue(Group::where('section_id', $this->section->id)->get()
            ->contains(fn ($g) => $g->members()->where('user_id', $moved)->exists() && $g->members()->count() === 3));
        Notification::assertSentTo($this->students, GroupAssigned::class);
        $this->assertSame('confirmed', GroupProposal::find($proposal['id'])->status);

        $this->actingAs($this->teacher)->postJson("/api/teacher/proposals/{$proposal['id']}/confirm")->assertStatus(409);
    }

    public function test_en_modo_libre_tambien_se_arma_con_ia(): void
    {
        // En libre la IA ayuda a repartir a los que quedaron sueltos.
        $this->section->update(['group_mode' => 'free']);

        $this->propose()->assertCreated()->assertJsonPath('data.source', 'ai');
    }

    public function test_la_ia_reparte_solo_a_los_alumnos_indicados_por_el_tablero(): void
    {
        $chosen = $this->students->take(4)->pluck('id')->all();

        $response = $this->actingAs($this->teacher)
            ->postJson("/api/teacher/sections/{$this->section->id}/proposals", ['group_size' => 2, 'user_ids' => $chosen])
            ->assertCreated();

        $placed = collect($response->json('data.groups'))->flatMap(fn ($g) => collect($g['members'])->pluck('id'))->sort()->values()->all();
        $this->assertSame(collect($chosen)->sort()->values()->all(), $placed);
    }

    public function test_con_menos_de_dos_alumnos_no_se_arma_con_ia(): void
    {
        $this->actingAs($this->teacher)
            ->postJson("/api/teacher/sections/{$this->section->id}/proposals", ['group_size' => 2, 'user_ids' => [$this->students[0]->id]])
            ->assertStatus(409);
    }

    public function test_docente_cambia_el_modo(): void
    {
        $this->actingAs($this->teacher)
            ->patchJson("/api/teacher/sections/{$this->section->id}/mode", ['group_mode' => 'free'])
            ->assertOk();

        $this->assertSame('free', $this->section->fresh()->group_mode);
    }

    public function test_inscritos_con_indice_solo_para_el_docente(): void
    {
        $this->actingAs($this->teacher)->getJson("/api/teacher/sections/{$this->section->id}/roster")
            ->assertOk()
            ->assertJsonCount(7, 'data')
            ->assertJsonPath('data.0.engagement.level', 'none');

        $this->actingAs($this->students[0])->getJson("/api/teacher/sections/{$this->section->id}/roster")
            ->assertForbidden();
    }

    public function test_si_la_ia_junta_a_los_de_compromiso_bajo_el_sistema_los_reparte(): void
    {
        // A1..A4 con compromiso bajo, A5..A7 sin datos. La IA junta a los cuatro bajos.
        $low = $this->students->take(4);
        foreach ($low as $student) {
            $round = \App\Models\CoevaluationRound::create(['section_id' => $this->section->id, 'closes_at' => now()]);
            $group = \App\Models\Group::factory()->create();
            \App\Models\PeerEvaluation::create([
                'round_id' => $round->id, 'group_id' => $group->id,
                'evaluator_id' => User::factory()->student()->create()->id, 'evaluated_id' => $student->id,
                'contribution' => 1, 'deadlines' => 1, 'communication' => 1, 'comment' => 'No aportó al trabajo.',
            ]);
        }
        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public array $prompts = [];

            public function generateJson(string $prompt, array $schema): array
            {
                $this->prompts[] = $prompt;

                return ['groups' => [
                    ['members' => ['A1', 'A2', 'A3'], 'leader' => 'A1', 'reason' => 'x'],
                    ['members' => ['A4', 'A5'], 'leader' => 'A5', 'reason' => 'x'],
                    ['members' => ['A6', 'A7'], 'leader' => 'A6', 'reason' => 'x'],
                ]];
            }
        });

        // El reparador devuelve a cada fijo a su grupo: se conserva la propuesta de la IA.
        $response = $this->propose()->assertCreated()->assertJsonPath('data.source', 'ai');

        $lowIds = $low->pluck('id')->all();
        foreach ($response->json('data.groups') as $group) {
            $lows = collect($group['members'])->whereIn('id', $lowIds)->count();
            $this->assertLessThanOrEqual(2, $lows, 'ningún grupo concentra a los de compromiso bajo');
        }
        $this->assertCount(1, app(AiClient::class)->prompts, 'no hizo falta reintentar');
    }

    public function test_si_la_ia_entrega_otra_cantidad_de_grupos_reintenta_y_usa_el_respaldo(): void
    {
        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public array $prompts = [];

            public function generateJson(string $prompt, array $schema): array
            {
                $this->prompts[] = $prompt;

                return ['groups' => [
                    ['members' => ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'], 'leader' => 'A1', 'reason' => 'x'],
                ]];
            }
        });

        $this->propose()->assertCreated()->assertJsonPath('data.source', 'fallback');

        $prompts = app(AiClient::class)->prompts;
        $this->assertCount(2, $prompts);
        $this->assertStringContainsString('"fixed"', $prompts[0]);
        $this->assertStringContainsString('corrígelos', $prompts[1]);
    }

    public function test_la_ia_respeta_los_fijos_y_ubica_al_resto(): void
    {
        $fake = new FakeAiClient;
        $this->app->instance(AiClient::class, $fake);

        $this->propose()->assertCreated()->assertJsonPath('data.source', 'ai');

        $this->assertStringContainsString('"free"', $fake->prompts[0]);
    }

    public function test_el_motivo_muestra_nombres_en_vez_de_codigos(): void
    {
        // A1..A7 siguen el orden de id; dos comparten nombre de pila para probar el nombre completo.
        $this->students[0]->update(['name' => 'Bruno Díaz']);
        $this->students[1]->update(['name' => 'Rocío Navarro']);
        $this->students[2]->update(['name' => 'Rocío Pérez']);
        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public function generateJson(string $prompt, array $schema): array
            {
                return ['groups' => [
                    ['members' => ['A1', 'A2', 'A3'], 'leader' => 'A1', 'reason' => 'Comparten el lunes en la mañana. A1 coordina y A2 con A3 cubren backend.'],
                    ['members' => ['A4', 'A5'], 'leader' => 'A4', 'reason' => 'A4 y A5 cubren frontend.'],
                    ['members' => ['A6', 'A7'], 'leader' => 'A6', 'reason' => 'A6 y A7 documentan.'],
                ]];
            }
        });

        $response = $this->propose()->assertCreated();

        $reasons = collect($response->json('data.groups'))->pluck('reason')->implode(' ');
        $this->assertStringContainsString('Bruno coordina y Rocío Navarro con Rocío Pérez cubren backend.', $reasons);
        $this->assertDoesNotMatchRegularExpression('/\bA\d+\b/', $reasons);
        $this->assertStringContainsString('Todos pueden el lunes en la mañana. Lidera Bruno.', $reasons);
    }
}
