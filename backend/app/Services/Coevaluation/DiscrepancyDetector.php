<?php

namespace App\Services\Coevaluation;

use App\Models\PeerEvaluation;
use Illuminate\Support\Collection;

/**
 * Marca una evaluación cuando su nota queda 2 o más puntos bajo la mediana de
 * las demás notas que recibió la misma persona en la misma ronda.
 */
class DiscrepancyDetector
{
    public const GAP = 2.0;

    /** @param  Collection<int, PeerEvaluation>  $sameRoundForEvaluated */
    public function isDiscrepant(PeerEvaluation $evaluation, Collection $sameRoundForEvaluated): bool
    {
        $others = $sameRoundForEvaluated
            ->reject(fn (PeerEvaluation $o) => $o->id === $evaluation->id || $o->annulled_at !== null)
            ->map(fn (PeerEvaluation $o) => $o->score);

        return $others->isNotEmpty() && ($others->median() - $evaluation->score) >= self::GAP;
    }
}
