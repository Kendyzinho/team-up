<?php

namespace App\Services\Grouping;

/**
 * Reparto sin IA. Reparte primero a los de compromiso alto, después a los de
 * compromiso bajo, luego a los sin datos (sin coevaluaciones previas) y al final
 * al resto, siempre al grupo que tiene menos de ese nivel (y, si empatan, al más
 * chico). Así cada grupo recibe la misma cantidad de cada nivel, con diferencia
 * de uno como máximo.
 */
class FallbackGrouper
{
    /** Orden en que se reparten los niveles. */
    private const ORDER = ['high', 'low', 'none', 'medium'];

    /**
     * @param  list<array{code: string, level: string, preferred_role: ?string}>  $students
     * @return array{groups: list<array{members: list<string>, leader: string, reason: string}>}
     */
    public function group(array $students, int $size): array
    {
        return ['groups' => array_map(fn (array $members) => [
            'members' => array_column($members, 'code'),
            'leader' => $this->leader($members),
            'reason' => '',
        ], $this->place($students, $size, self::ORDER))];
    }

    /**
     * Solo los puestos fijos: dónde va cada estudiante de compromiso alto, bajo
     * y sin datos. Son los mismos que usa el reparto completo.
     *
     * @return list<list<string>> Códigos por grupo.
     */
    public function anchors(array $students, int $size): array
    {
        $buckets = $this->place($students, $size, ['high', 'low', 'none']);

        return array_map(fn (array $members) => array_column($members, 'code'), $buckets);
    }

    /** @return list<list<array>> */
    private function place(array $students, int $size, array $order): array
    {
        $n = count($students);
        $k = max(1, (int) ceil($n / $size));
        $max = (int) ceil($n / $k);

        $buckets = array_fill(0, $k, []);
        $perLevel = array_fill(0, $k, ['high' => 0, 'low' => 0, 'none' => 0, 'medium' => 0]);

        foreach ($order as $level) {
            foreach ($students as $student) {
                if ($this->level($student) !== $level) {
                    continue;
                }
                $target = null;
                foreach (array_keys($buckets) as $i) {
                    if (count($buckets[$i]) >= $max) {
                        continue;
                    }
                    if ($target === null
                        || $perLevel[$i][$level] < $perLevel[$target][$level]
                        || ($perLevel[$i][$level] === $perLevel[$target][$level] && count($buckets[$i]) < count($buckets[$target]))) {
                        $target = $i;
                    }
                }
                $buckets[$target][] = $student;
                $perLevel[$target][$level]++;
            }
        }

        return $buckets;
    }

    private function level(array $student): string
    {
        return in_array($student['level'], ['high', 'low', 'none'], true) ? $student['level'] : 'medium';
    }

    /** Prefiere a quien elige el rol de líder sin ser de compromiso bajo; si no, al primero que no sea bajo. */
    private function leader(array $members): string
    {
        $candidates = array_values(array_filter($members, fn ($m) => $m['level'] !== 'low')) ?: $members;

        foreach ($candidates as $member) {
            if (($member['preferred_role'] ?? null) === 'lead') {
                return $member['code'];
            }
        }

        return $candidates[0]['code'];
    }
}
