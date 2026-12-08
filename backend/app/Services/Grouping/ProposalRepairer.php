<?php

namespace App\Services\Grouping;

/**
 * Corrige los errores mecánicos de una propuesta de la IA antes de validarla,
 * para no descartar un buen reparto por un detalle:
 * - devuelve a su grupo a los estudiantes fijos que la IA movió,
 * - quita códigos inventados y repetidos,
 * - ubica a los que faltan en los grupos con cupo,
 * - cambia al líder si tiene compromiso bajo (o no es integrante).
 * Si la IA entregó otra cantidad de grupos no la toca: eso lo rechaza el validador.
 */
class ProposalRepairer
{
    private const RANK = ['high' => 0, 'medium' => 1, 'none' => 1, 'low' => 2];

    /**
     * @param  array{groups?: list<array{members?: list<string>, leader?: string, reason?: string}>}  $proposal
     * @param  list<array{code: string, level: string, preferred_role: ?string}>  $students
     * @param  list<list<string>>  $anchors  Estudiantes fijos por grupo.
     * @param  list<int>  $sizes  Tamaño objetivo de cada grupo.
     */
    public function repair(array $proposal, array $students, array $anchors, array $sizes): array
    {
        $groups = $proposal['groups'] ?? [];
        if (count($groups) !== count($anchors)) {
            return $proposal;
        }

        $byCode = array_column($students, null, 'code');
        $anchored = [];
        foreach ($anchors as $i => $fixed) {
            foreach ($fixed as $code) {
                $anchored[$code] = $i;
            }
        }

        // 1. Fijos en su grupo; el resto, sin inventados ni repetidos, en el orden de la IA.
        $seen = $anchored;
        $members = [];
        foreach ($groups as $i => $group) {
            $members[$i] = $anchors[$i];
            foreach ($group['members'] ?? [] as $code) {
                if (isset($byCode[$code]) && ! isset($seen[$code])) {
                    $members[$i][] = $code;
                    $seen[$code] = true;
                }
            }
        }

        // 2. Los que sobran en un grupo pasan a la lista de pendientes junto a los que faltan.
        $pending = array_values(array_diff(array_keys($byCode), array_keys($seen)));
        foreach ($members as $i => $list) {
            while (count($members[$i]) > $sizes[$i]) {
                $extra = $this->lastFree($members[$i], $anchored);
                if ($extra === null) {
                    break;
                }
                $members[$i] = array_values(array_diff($members[$i], [$extra]));
                $pending[] = $extra;
            }
        }

        // 3. Cada pendiente va al grupo al que más le falta para su tamaño.
        foreach ($pending as $code) {
            $target = 0;
            foreach ($members as $i => $list) {
                if ($sizes[$i] - count($list) > $sizes[$target] - count($members[$target])) {
                    $target = $i;
                }
            }
            $members[$target][] = $code;
        }

        // 4. Líder: se respeta el de la IA salvo que no sea integrante o tenga compromiso bajo.
        return ['groups' => array_map(fn ($i) => [
            'members' => $members[$i],
            'leader' => $this->leader($groups[$i]['leader'] ?? null, $members[$i], $byCode),
            'reason' => $groups[$i]['reason'] ?? '',
        ], array_keys($groups))];
    }

    /** Último integrante que no es fijo (el que se puede mover). */
    private function lastFree(array $members, array $anchored): ?string
    {
        foreach (array_reverse($members) as $code) {
            if (! isset($anchored[$code])) {
                return $code;
            }
        }

        return null;
    }

    private function leader(?string $proposed, array $members, array $byCode): string
    {
        $level = fn (string $code) => $byCode[$code]['level'] ?? 'none';
        $allLow = array_filter($members, fn ($c) => $level($c) !== 'low') === [];

        if (in_array($proposed, $members, true) && ($level($proposed) !== 'low' || $allLow)) {
            return $proposed;
        }

        $candidates = $members;
        usort($candidates, function ($a, $b) use ($level, $byCode) {
            $byRank = self::RANK[$level($a)] <=> self::RANK[$level($b)];
            if ($byRank !== 0) {
                return $byRank;
            }
            $leadA = ($byCode[$a]['preferred_role'] ?? null) === 'lead' ? 0 : 1;
            $leadB = ($byCode[$b]['preferred_role'] ?? null) === 'lead' ? 0 : 1;

            return $leadA <=> $leadB;
        });

        // Quien prefiere coordinar gana si no es de compromiso bajo, aunque haya alguien de nivel más alto.
        foreach ($candidates as $code) {
            if ($level($code) !== 'low' && ($byCode[$code]['preferred_role'] ?? null) === 'lead') {
                return $code;
            }
        }

        return $candidates[0];
    }
}
