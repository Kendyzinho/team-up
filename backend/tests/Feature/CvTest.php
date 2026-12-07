<?php

namespace Tests\Feature;

use App\Models\CoevaluationRound;
use App\Models\CvEntry;
use App\Models\Group;
use App\Models\PeerEvaluation;
use App\Models\Skill;
use App\Models\Subject;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiUnavailable;
use App\Services\Ai\FakeAiClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CvTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    protected function setUp(): void
    {
        parent::setUp();
        $this->student = User::factory()->student()->create(['name' => 'Ana Prueba', 'career' => 'Ingeniería Civil en Computación e Informática']);
        $this->student->profile()->create(['github_url' => 'https://github.com/ana']);
        $this->student->skills()->attach(Skill::create(['name' => 'Backend']));
        $subject = Subject::factory()->create(['name' => 'Bases de Datos', 'area' => 'DI', 'credits' => 6, 'semester' => 6]);
        Subject::factory()->create(['credits' => 4, 'semester' => 7]);
        $this->student->approvedSubjects()->attach($subject, ['period' => '2025-1']);

        $group = Group::factory()->create(['name' => 'Equipo Datos', 'description' => 'Sistema de inventario', 'leader_id' => $this->student->id]);
        $group->members()->create(['user_id' => $this->student->id, 'role' => 'leader']);
        $group->section->subject->update(['semester' => null]); // fuera de la malla

        $round = CoevaluationRound::create(['section_id' => $group->section_id, 'closes_at' => now()]);
        PeerEvaluation::create([
            'round_id' => $round->id, 'group_id' => $group->id,
            'evaluator_id' => User::factory()->student()->create()->id, 'evaluated_id' => $this->student->id,
            'contribution' => 1, 'deadlines' => 1, 'communication' => 1, 'comment' => 'Comentario secreto de coevaluación',
        ]);
    }

    public function test_arma_el_curriculum_con_lo_de_la_plataforma(): void
    {
        $response = $this->actingAs($this->student)->getJson('/api/my/cv')->assertOk();

        $response->assertJsonPath('data.name', 'Ana Prueba')
            ->assertJsonPath('data.progress.percent', 60)
            ->assertJsonPath('data.skills', ['Backend'])
            ->assertJsonPath('data.projects.0.group', 'Equipo Datos')
            ->assertJsonPath('data.projects.0.role', 'leader')
            ->assertJsonPath('data.education.0.area', 'Datos e IA')
            ->assertJsonPath('data.education.0.subjects', ['Bases de Datos'])
            ->assertJsonPath('data.links.github_url', 'https://github.com/ana');
        $this->assertStringNotContainsString('secreto', $response->getContent());
    }

    public function test_crud_de_entradas_propias(): void
    {
        $id = $this->actingAs($this->student)->postJson('/api/my/cv/entries', [
            'type' => 'experience', 'title' => 'Práctica profesional', 'organization' => 'Empresa X',
            'start_date' => '2026-01-05', 'end_date' => '2026-02-28', 'description' => 'Desarrollo web',
        ])->assertCreated()->json('data.id');

        $this->actingAs($this->student)->putJson("/api/my/cv/entries/{$id}", ['type' => 'experience', 'title' => 'Práctica I'])->assertOk();
        $this->actingAs($this->student)->getJson('/api/my/cv')->assertJsonPath('data.entries.experience.0.title', 'Práctica I');

        $intruder = User::factory()->student()->create();
        $this->actingAs($intruder)->deleteJson("/api/my/cv/entries/{$id}")->assertNotFound();
        $this->actingAs($this->student)->deleteJson("/api/my/cv/entries/{$id}")->assertOk();
        $this->assertSame(0, CvEntry::count());
    }

    public function test_genera_el_resumen_sin_nombre_ni_coevaluacion(): void
    {
        $fake = new FakeAiClient;
        $this->app->instance(AiClient::class, $fake);

        $this->actingAs($this->student)->postJson('/api/my/cv/summary')->assertOk()->assertJsonPath('data.summary', fn ($s) => strlen($s) > 10);

        $this->assertStringNotContainsString('Ana', $fake->prompts[0]);
        $this->assertStringNotContainsString('secreto', $fake->prompts[0]);
        $this->assertNotNull($this->student->profile->fresh()->cv_summary);
    }

    public function test_si_la_ia_falla_devuelve_503(): void
    {
        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public function generateJson(string $prompt, array $schema): array
            {
                throw new AiUnavailable('caída');
            }
        });

        $this->actingAs($this->student)->postJson('/api/my/cv/summary')->assertStatus(503);
    }

    public function test_edita_el_resumen_y_descarga_pdf(): void
    {
        $this->actingAs($this->student)->putJson('/api/my/cv/summary', ['summary' => 'Mi resumen editado.'])->assertOk();

        $response = $this->actingAs($this->student)->get('/api/my/cv/pdf')->assertOk();
        $this->assertSame('application/pdf', $response->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF', $response->getContent());
    }
}
