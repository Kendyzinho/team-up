<?php

namespace Tests\Unit;

use App\Models\PeerEvaluation;
use App\Services\Coevaluation\DiscrepancyDetector;
use Tests\TestCase;

class DiscrepancyDetectorTest extends TestCase
{
    private function evaluation(int $id, int $score, bool $annulled = false): PeerEvaluation
    {
        $e = new PeerEvaluation([
            'contribution' => $score,
            'deadlines' => $score,
            'communication' => $score,
            'annulled_at' => $annulled ? now() : null,
        ]);
        $e->id = $id;

        return $e;
    }

    public function test_marca_la_nota_muy_bajo_las_demas(): void
    {
        $target = $this->evaluation(1, 2);
        $all = collect([$target, $this->evaluation(2, 5), $this->evaluation(3, 5), $this->evaluation(4, 5)]);

        $this->assertTrue((new DiscrepancyDetector)->isDiscrepant($target, $all));
    }

    public function test_no_marca_si_la_diferencia_es_menor_a_dos(): void
    {
        $target = $this->evaluation(1, 2);
        $all = collect([$target, $this->evaluation(2, 3), $this->evaluation(3, 3)]);

        $this->assertFalse((new DiscrepancyDetector)->isDiscrepant($target, $all));
    }

    public function test_no_marca_si_no_hay_otras(): void
    {
        $target = $this->evaluation(1, 1);

        $this->assertFalse((new DiscrepancyDetector)->isDiscrepant($target, collect([$target])));
    }

    public function test_ignora_las_anuladas_al_comparar(): void
    {
        $target = $this->evaluation(1, 2);
        $all = collect([$target, $this->evaluation(2, 5, annulled: true), $this->evaluation(3, 3)]);

        $this->assertFalse((new DiscrepancyDetector)->isDiscrepant($target, $all));
    }
}
