<?php

namespace App\Services\Ai;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/** Gemini por REST con salida estructurada (JSON con esquema). */
class GeminiClient implements AiClient
{
    private const URL = 'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent';

    public function __construct(private string $key, private string $model)
    {
    }

    public function generateJson(string $prompt, array $schema): array
    {
        try {
            // Ante un 429 (límite por minuto) espera 2 s y reintenta una vez.
            $response = Http::timeout(45)
                ->retry(2, 2000, fn ($e) => $e instanceof RequestException && $e->response->status() === 429, throw: false)
                ->withHeaders(['x-goog-api-key' => $this->key])
                ->post(sprintf(self::URL, $this->model), [
                    'contents' => [['parts' => [['text' => $prompt]]]],
                    'generationConfig' => [
                        'responseMimeType' => 'application/json',
                        'responseSchema' => $schema,
                    ],
                ]);
        } catch (ConnectionException $e) {
            throw new AiUnavailable('No hay conexión con la IA.', 0, $e);
        }

        if ($response->failed()) {
            Log::warning('Gemini respondió con error', ['status' => $response->status(), 'body' => $response->json('error.message')]);
            throw new AiUnavailable('La IA no está disponible (código '.$response->status().').');
        }

        $data = json_decode((string) $response->json('candidates.0.content.parts.0.text'), true);

        if (! is_array($data)) {
            throw new AiUnavailable('La IA devolvió una respuesta que no es JSON.');
        }

        return $data;
    }
}
