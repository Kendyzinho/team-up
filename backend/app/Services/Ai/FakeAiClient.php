<?php

namespace App\Services\Ai;

/**
 * Respuestas fijas para pruebas y para trabajar sin clave. Reconoce el tipo
 * de pedido por las propiedades del esquema.
 */
class FakeAiClient implements AiClient
{
    /** @var list<string> */
    public array $prompts = [];

    public function generateJson(string $prompt, array $schema): array
    {
        $this->prompts[] = $prompt;
        $properties = array_keys($schema['properties'] ?? []);

        return match (true) {
            in_array('groups', $properties, true) => $this->groups($prompt),
            in_array('flags', $properties, true) => $this->flags($prompt),
            in_array('summary', $properties, true) => ['summary' => 'Estudiante de Ingeniería Civil en Computación e Informática con experiencia en proyectos de desarrollo de software en equipo.'],
            default => [],
        };
    }

    /** Completa el plan del prompt: deja los fijos y reparte los libres hasta cada tamaño. */
    private function groups(string $prompt): array
    {
        if (! preg_match('/\{"groups":\[.*?\],"free":\[.*?\]\}/s', $prompt, $match)) {
            return ['groups' => []];
        }
        $plan = json_decode($match[0], true);
        $free = $plan['free'];
        $profiles = json_decode(substr($prompt, (int) strrpos($prompt, "Estudiantes:\n") + 13), true) ?? [];
        $levels = array_column($profiles, 'engagement', 'code');
        $groups = [];
        foreach ($plan['groups'] as $g) {
            $members = $g['fixed'];
            while (count($members) < $g['size'] && $free !== []) {
                $members[] = array_shift($free);
            }
            $notLow = array_values(array_filter($members, fn ($c) => ($levels[$c] ?? 'none') !== 'low'));
            $groups[] = ['members' => $members, 'leader' => $notLow[0] ?? $members[0], 'reason' => 'Grupo equilibrado de prueba.'];
        }

        return ['groups' => $groups];
    }

    /** Marca los comentarios positivos que vienen con nota baja. */
    private function flags(string $prompt): array
    {
        $json = substr($prompt, (int) strpos($prompt, '['));
        $items = json_decode($json, true) ?? [];
        $flags = [];
        foreach ($items as $item) {
            if (($item['score'] ?? 5) <= 2 && preg_match('/\b(bien|cumpli|excelente)/iu', $item['comment'] ?? '')) {
                $flags[] = ['id' => $item['id'], 'reason' => 'El comentario es positivo pero la nota es baja.'];
            }
        }

        return ['flags' => $flags];
    }
}
