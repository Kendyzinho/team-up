<?php

namespace Tests\Feature;

use App\Models\CoevaluationRound;
use App\Models\Group;
use App\Models\PeerEvaluation;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiUnavailable;
use App\Services\Ai\FakeAiClient;
use App\Services\Coevaluation\CommentReviewer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CommentReviewTest extends TestCase
{
    use RefreshDatabase;

    private CoevaluationRound $round;

    private User $teacher;

    protected function setUp(): void
    {
        parent::setUp();
        $this->teacher = User::factory()->teacher()->create();
        $group = Group::factory()->create();
        $group->section->update(['teacher_id' => $this->teacher->id]);
        $this->round = CoevaluationRound::create(['section_id' => $group->section_id, 'closes_at' => now()->addDay()]);

        $mk = fn (int $score, ?string $comment, string $evaluatedName) => PeerEvaluation::create([
            'round_id' => $this->round->id,
            'group_id' => $group->id,
            'evaluator_id' => User::factory()->student()->create()->id,
            'evaluated_id' => User::factory()->student()->create(['name' => $evaluatedName])->id,
            'contribution' => $score,
            'deadlines' => $score,
            'communication' => $score,
            'comment' => $comment,
        ]);

        $mk(1, 'Trabajó muy bien, siempre cumplió.', 'Rosa Contradicha');
        $mk(1, 'No entregó nada a tiempo.', 'Pedro Coherente');
        $mk(5, null, 'Sin Comentario');
    }

    public function test_marca_solo_los_comentarios_que_contradicen_la_nota(): void
    {
        app(CommentReviewer::class)->review($this->round);

        $flagged = PeerEvaluation::whereNotNull('ai_flag')->with('evaluated')->get();
        $this->assertCount(1, $flagged);
        $this->assertSame('Rosa Contradicha', $flagged[0]->evaluated->name);
        $this->assertNotNull($this->round->fresh()->ai_reviewed_at);
    }

    public function test_hace_una_sola_consulta_sin_nombres(): void
    {
        $fake = new FakeAiClient;
        $this->app->instance(AiClient::class, $fake);

        app(CommentReviewer::class)->review($this->round);

        $this->assertCount(1, $fake->prompts);
        $this->assertStringNotContainsString('Rosa', $fake->prompts[0]);
        $this->assertStringNotContainsString('Pedro', $fake->prompts[0]);
    }

    public function test_si_la_ia_falla_no_marca_nada_y_se_puede_reintentar(): void
    {
        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public function generateJson(string $prompt, array $schema): array
            {
                throw new AiUnavailable('caída');
            }
        });

        $this->assertFalse(app(CommentReviewer::class)->review($this->round));
        $this->assertSame(0, PeerEvaluation::whereNotNull('ai_flag')->count());
        $this->assertNull($this->round->fresh()->ai_reviewed_at);
    }

    public function test_cerrar_la_ronda_dispara_la_revision(): void
    {
        $this->actingAs($this->teacher)->postJson("/api/teacher/coevaluations/{$this->round->id}/close")->assertOk();

        $this->assertSame(1, PeerEvaluation::whereNotNull('ai_flag')->count());
    }

    public function test_el_docente_puede_reintentar_la_revision(): void
    {
        $this->round->update(['closed_at' => now()]);

        $this->actingAs($this->teacher)->postJson("/api/teacher/coevaluations/{$this->round->id}/review")
            ->assertOk()->assertJsonPath('data.ai_reviewed_at', fn ($v) => $v !== null);
    }

    public function test_ronda_vencida_se_cierra_y_revisa_al_verla(): void
    {
        $this->round->update(['closes_at' => now()->subDay()]);

        $this->actingAs($this->teacher)->getJson("/api/teacher/coevaluations/{$this->round->id}")->assertOk();

        $this->assertNotNull($this->round->fresh()->closed_at);
        $this->assertSame(1, PeerEvaluation::whereNotNull('ai_flag')->count());
    }
}
