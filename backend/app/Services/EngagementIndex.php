<?php

namespace App\Services;

use App\Models\PeerEvaluation;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Índice de compromiso: mediana de las notas recibidas en coevaluaciones de
 * los últimos 2 años, sin contar las anuladas. Privado: solo docente y admin.
 */
class EngagementIndex
{
    public const WINDOW_YEARS = 2;

    /** @return array{level: string, value: ?float, count: int} */
    public function for(User $student): array
    {
        return $this->forMany(collect([$student]))[$student->id];
    }

    /**
     * @param  Collection<int, User>  $students
     * @return array<int, array{level: string, value: ?float, count: int}>
     */
    public function forMany(Collection $students): array
    {
        $ids = $students->pluck('id');

        $scores = PeerEvaluation::query()
            ->whereIn('evaluated_id', $ids)
            ->whereNull('annulled_at')
            ->where('created_at', '>=', now()->subYears(self::WINDOW_YEARS))
            ->get()
            ->groupBy('evaluated_id');

        return $ids->mapWithKeys(fn (int $id) => [$id => $this->summarize(
            ($scores[$id] ?? collect())->map(fn (PeerEvaluation $e) => $e->score)
        )])->all();
    }

    public function level(float $value): string
    {
        return match (true) {
            $value >= 4.0 => 'high',
            $value >= 3.0 => 'medium',
            default => 'low',
        };
    }

    /** @param  Collection<int, float>  $scores */
    private function summarize(Collection $scores): array
    {
        if ($scores->isEmpty()) {
            return ['level' => 'none', 'value' => null, 'count' => 0];
        }

        $value = round((float) $scores->median(), 1);

        return ['level' => $this->level($value), 'value' => $value, 'count' => $scores->count()];
    }
}
