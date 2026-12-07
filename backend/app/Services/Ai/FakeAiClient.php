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

    /** Reparte los códigos A1..An en orden, en grupos del tamaño pedido. */
    private function groups(string $prompt): array
    {
        preg_match_all('/"code":\s*"(A\d+)"/', $prompt, $codes);
        preg_match('/TAMAÑO:\s*(\d+)/', $prompt, $size);
        $codes = $codes[1];
        $size = (int) ($size[1] ?? 5);
        $k = max(1, (int) ceil(count($codes) / $size));

        $groups = array_fill(0, $k, []);
        foreach ($codes as $i => $code) {
            $groups[$i % $k][] = $code;
        }

        return ['groups' => array_map(fn (array $members) => [
            'members' => $members,
            'leader' => $members[0],
            'reason' => 'Grupo equilibrado de prueba.',
        ], $groups)];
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
