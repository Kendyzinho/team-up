<?php

namespace App\Services\Grouping;

/**
 * Revisa que una propuesta de grupos cumpla las reglas antes de mostrarla:
 * cada alumno una vez, sin códigos inventados, cantidad y tamaño correctos y
 * líder dentro de su grupo.
 */
class ProposalValidator
{
    /**
     * @param  array{groups?: list<array{members?: list<string>, leader?: string}>}  $proposal
     * @param  list<string>  $codes  Códigos de los alumnos a repartir.
     * @return list<string> Errores en español (vacío si es válida).
     */
    public function validate(array $proposal, array $codes, int $size): array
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

        return $errors;
    }
}
