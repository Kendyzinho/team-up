<?php

namespace App\Services\Grouping;

/**
 * Reparto sin IA: ordena por compromiso y reparte en serpentina
 * (1, 2, 3, 3, 2, 1...) para que cada grupo reciba alumnos de cada nivel.
 */
class FallbackGrouper
{
    private const ORDER = ['high' => 0, 'medium' => 1, 'none' => 1, 'low' => 2];

    /**
     * @param  list<array{code: string, level: string, preferred_role: ?string}>  $students
     * @return array{groups: list<array{members: list<string>, leader: string, reason: string}>}
     */
    public function group(array $students, int $size): array
    {
        usort($students, fn ($a, $b) => (self::ORDER[$a['level']] ?? 1) <=> (self::ORDER[$b['level']] ?? 1));

        $k = max(1, (int) ceil(count($students) / $size));
        $buckets = array_fill(0, $k, []);

        foreach ($students as $i => $student) {
            $round = intdiv($i, $k);
            $position = $i % $k;
            $buckets[$round % 2 === 0 ? $position : $k - 1 - $position][] = $student;
        }

        return ['groups' => array_map(fn (array $members) => [
            'members' => array_column($members, 'code'),
            'leader' => $this->leader($members),
            'reason' => 'Reparto automático equilibrado por compromiso (sin IA).',
        ], $buckets)];
    }

    private function leader(array $members): string
    {
        foreach ($members as $member) {
            if (($member['preferred_role'] ?? null) === 'lead') {
                return $member['code'];
            }
        }

        return $members[0]['code'];
    }
}
