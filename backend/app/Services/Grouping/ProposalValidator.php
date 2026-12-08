<?php

namespace App\Services\Grouping;

/**
 * Revisa que una propuesta de grupos cumpla las reglas antes de mostrarla:
 * cada alumno una vez, sin códigos inventados, cantidad y tamaño correctos,
 * líder dentro de su grupo y, si se entregan los niveles de compromiso,
 * equilibrio: los "high" repartidos y los "low" y "none" (sin datos) sin concentrarse.
 */
class ProposalValidator
{
    /**
     * @param  array{groups?: list<array{members?: list<string>, leader?: string}>}  $proposal
     * @param  list<string>  $codes  Códigos de los alumnos a repartir.
     * @param  array<string, string>  $levels  Código => high|medium|low|none (opcional).
     * @return list<string> Errores en español (vacío si es válida).
     */
    public function validate(array $proposal, array $codes, int $size, array $levels = []): array
    {
        $n = count($codes);
        if ($n === 0) {
            return ['No hay alumnos para repartir.'];
        }

        $errors = [];
        $k = (int) ceil($n / $size);
        $min = intdiv($n, $k);
        $max = (int) ceil($n / $k);
        $groups = $proposal['groups'] ?? [];

        if (count($groups) !== $k) {
            $errors[] = "Se esperaban {$k} grupos y llegaron ".count($groups).'.';
        }

        $seen = [];
        foreach ($groups as $i => $group) {
            $number = $i + 1;
            $members = $group['members'] ?? [];
            $count = count($members);

            if ($count < $min || $count > $max) {
                $errors[] = "Grupo {$number} tiene {$count} integrantes (debe tener entre {$min} y {$max}).";
            }
            if (! in_array($group['leader'] ?? null, $members, true)) {
                $errors[] = "El líder del grupo {$number} no es integrante.";
            }
            foreach ($members as $code) {
                if (! in_array($code, $codes, true)) {
                    $errors[] = "Código desconocido: {$code}.";
                } elseif (isset($seen[$code])) {
                    $errors[] = "{$code} está repetido.";
                }
                $seen[$code] = true;
            }
        }

        foreach (array_diff($codes, array_keys($seen)) as $missing) {
            $errors[] = "Falta {$missing}.";
        }

        if ($levels !== [] && count($groups) === $k) {
            array_push($errors, ...$this->balanceErrors($groups, $levels, $k));
        }

        return $errors;
    }

    /** Mínimo de "high" y máximo de "low" y "none" por grupo para un reparto parejo. */
    public static function limits(array $levels, int $k): array
    {
        $counts = array_count_values($levels);

        return [
            'min_high' => intdiv($counts['high'] ?? 0, $k),
            'max_low' => (int) ceil(($counts['low'] ?? 0) / $k),
            'max_none' => (int) ceil(($counts['none'] ?? 0) / $k),
        ];
    }

    private function balanceErrors(array $groups, array $levels, int $k): array
    {
        ['min_high' => $minHigh, 'max_low' => $maxLow, 'max_none' => $maxNone] = self::limits($levels, $k);
        $errors = [];

        foreach ($groups as $i => $group) {
            $number = $i + 1;
            $members = $group['members'] ?? [];
            $memberLevels = array_map(fn ($c) => $levels[$c] ?? 'none', $members);
            $count = array_count_values($memberLevels);
            $high = $count['high'] ?? 0;
            $low = $count['low'] ?? 0;

            if ($high < $minHigh) {
                $errors[] = "El grupo {$number} debe tener al menos {$minHigh} estudiante(s) de compromiso alto y tiene {$high}.";
            }
            if ($low > $maxLow) {
                $errors[] = "El grupo {$number} tiene {$low} estudiante(s) de compromiso bajo (máximo {$maxLow}).";
            }
            $none = $count['none'] ?? 0;
            if ($none > $maxNone) {
                $errors[] = "El grupo {$number} tiene {$none} estudiante(s) sin datos de compromiso (máximo {$maxNone}).";
            }
            $leader = $group['leader'] ?? null;
            if (($levels[$leader] ?? null) === 'low' && $low < count($members)) {
                $errors[] = "El líder del grupo {$number} tiene compromiso bajo; elige a otro integrante.";
            }
        }

        return $errors;
    }
}
