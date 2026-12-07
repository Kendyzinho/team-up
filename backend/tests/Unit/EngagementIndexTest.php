<?php

namespace Tests\Unit;

use App\Models\CoevaluationRound;
use App\Models\Group;
use App\Models\PeerEvaluation;
use App\Models\User;
use App\Services\EngagementIndex;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class EngagementIndexTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    private CoevaluationRound $round;

    private Group $group;

    protected function setUp(): void
    {
        parent::setUp();
        $this->student = User::factory()->student()->create();
        $this->group = Group::factory()->create();
        $this->round = CoevaluationRound::create([
            'section_id' => $this->group->section_id,
            'closes_at' => now(),
        ]);
    }

    private function evaluation(int $score, ?Carbon $at = null, bool $annulled = false): void
    {
        $evaluation = PeerEvaluation::create([
            'round_id' => $this->round->id,
            'group_id' => $this->group->id,
            'evaluator_id' => User::factory()->student()->create()->id,
            'evaluated_id' => $this->student->id,
            'contribution' => $score,
            'deadlines' => $score,
            'communication' => $score,
            'annulled_at' => $annulled ? now() : null,
        ]);
        $evaluation->forceFill(['created_at' => $at ?? now()])->save();
    }

    public function test_usa_la_mediana(): void
    {
        foreach ([5, 5, 4, 1] as $score) {
            $this->evaluation($score);
        }

        $this->assertSame(
            ['level' => 'high', 'value' => 4.5, 'count' => 4],
            (new EngagementIndex)->for($this->student),
        );
    }

    public function test_ignora_evaluaciones_de_hace_mas_de_dos_anios(): void
    {
        $this->evaluation(1, now()->subYears(3));
        $this->evaluation(5);

        $this->assertSame(['level' => 'high', 'value' => 5.0, 'count' => 1], (new EngagementIndex)->for($this->student));
    }

    public function test_ignora_anuladas(): void
    {
        $this->evaluation(1, annulled: true);
        $this->evaluation(4);

        $this->assertSame(['level' => 'high', 'value' => 4.0, 'count' => 1], (new EngagementIndex)->for($this->student));
    }

    public function test_sin_evaluaciones(): void
    {
        $this->assertSame(['level' => 'none', 'value' => null, 'count' => 0], (new EngagementIndex)->for($this->student));
    }

    public function test_niveles(): void
    {
        $index = new EngagementIndex;
        $this->assertSame('high', $index->level(4.0));
        $this->assertSame('medium', $index->level(3.9));
        $this->assertSame('medium', $index->level(3.0));
        $this->assertSame('low', $index->level(2.9));
    }

    public function test_calcula_varios_alumnos_en_una_consulta(): void
    {
        $this->evaluation(5);
        $other = User::factory()->student()->create();

        $result = (new EngagementIndex)->forMany(collect([$this->student, $other]));

        $this->assertSame('high', $result[$this->student->id]['level']);
        $this->assertSame('none', $result[$other->id]['level']);
    }
}
