<?php

namespace App\Services\Ai;

/** Modelo de lenguaje que responde JSON con un esquema dado. */
interface AiClient
{
    /**
     * @param  array<string, mixed>  $schema  Esquema de la respuesta (formato de Gemini).
     * @return array<string, mixed>
     *
     * @throws AiUnavailable si la IA no responde, llegó al límite o devolvió algo inválido.
     */
    public function generateJson(string $prompt, array $schema): array;
}
