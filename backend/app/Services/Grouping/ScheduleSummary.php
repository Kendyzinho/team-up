<?php

namespace App\Services\Grouping;

/**
 * Describe en español los horarios que comparte un grupo, a partir de la
 * disponibilidad de cada integrante ("lun" => ["m", "t"], ...). Lo calcula el
 * sistema para que el motivo del grupo no dependa de la IA en este dato.
 */
class ScheduleSummary
{
    private const DAYS = ['lun' => 'lunes', 'mar' => 'martes', 'mie' => 'miércoles', 'jue' => 'jueves', 'vie' => 'viernes', 'sab' => 'sábado'];

    private const BLOCKS = ['m' => 'en la mañana', 't' => 'en la tarde', 'n' => 'en la noche'];

    /** @param  list<array<string, list<string>>>  $availabilities  Una por integrante. */
    public function describe(array $availabilities): string
    {
        $total = count($availabilities);
        $counts = [];
        foreach ($availabilities as $availability) {
            foreach ($availability as $day => $blocks) {
                foreach (array_unique($blocks) as $block) {
                    if (isset(self::DAYS[$day], self::BLOCKS[$block])) {
                        $counts[$block][$day] = ($counts[$block][$day] ?? 0) + 1;
                    }
                }
            }
        }

        if ($total === 0 || $counts === []) {
            return '';
        }

        // Bloques que comparten todos, agrupados por parte del día: "lunes y miércoles en la mañana".
        $parts = [];
        foreach (array_keys(self::BLOCKS) as $block) {
            $days = array_keys(array_filter($counts[$block] ?? [], fn ($n) => $n === $total));
            $days = array_values(array_intersect(array_keys(self::DAYS), $days));
            if ($days !== []) {
                $parts[] = $this->list(array_map(fn ($d) => self::DAYS[$d], $days)).' '.self::BLOCKS[$block];
            }
        }

        if ($parts !== []) {
            $last = array_pop($parts);

            return 'Todos pueden el '.($parts === [] ? $last : implode(', el ', $parts).', y el '.$last).'.';
        }

        // Nadie comparte un bloque: se muestra el más repetido.
        $best = null;
        foreach (array_keys(self::DAYS) as $day) {
            foreach (array_keys(self::BLOCKS) as $block) {
                $n = $counts[$block][$day] ?? 0;
                if ($best === null || $n > $best[2]) {
                    $best = [$day, $block, $n];
                }
            }
        }
        [$day, $block, $n] = $best;

        return 'No tienen un horario común a todos; el más compartido es el '.self::DAYS[$day].' '.self::BLOCKS[$block]." ({$n} de {$total}).";
    }

    private function list(array $items): string
    {
        $last = array_pop($items);

        return $items === [] ? $last : implode(', ', $items).' y '.$last;
    }
}
