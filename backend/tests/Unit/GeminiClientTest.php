<?php

namespace Tests\Unit;

use App\Services\Ai\AiUnavailable;
use App\Services\Ai\GeminiClient;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GeminiClientTest extends TestCase
{
    private function client(): GeminiClient
    {
        return new GeminiClient('clave-de-prueba', 'gemini-3.5-flash-lite');
    }

    private const SCHEMA = ['type' => 'OBJECT', 'properties' => ['ok' => ['type' => 'BOOLEAN']]];

    public function test_decodifica_la_respuesta_json(): void
    {
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => '{"ok": true}']]]]],
        ])]);

        $this->assertSame(['ok' => true], $this->client()->generateJson('hola', self::SCHEMA));

        Http::assertSent(function (Request $request) {
            return str_contains($request->url(), 'models/gemini-3.5-flash-lite:generateContent')
                && $request->hasHeader('x-goog-api-key', 'clave-de-prueba')
                && $request['generationConfig']['responseMimeType'] === 'application/json'
                && $request['generationConfig']['responseSchema'] === self::SCHEMA;
        });
    }

    public function test_limite_de_uso_lanza_ai_unavailable(): void
    {
        Http::fake(['*' => Http::response(['error' => ['code' => 429]], 429)]);

        $this->expectException(AiUnavailable::class);
        $this->client()->generateJson('hola', self::SCHEMA);
    }

    public function test_ante_un_429_espera_y_reintenta_una_vez(): void
    {
        Http::fake(['*' => Http::sequence()
            ->push(['error' => ['code' => 429]], 429)
            ->push(['candidates' => [['content' => ['parts' => [['text' => '{"ok": true}']]]]]])]);

        $this->assertSame(['ok' => true], $this->client()->generateJson('hola', self::SCHEMA));
        Http::assertSentCount(2);
    }

    public function test_texto_que_no_es_json_lanza_ai_unavailable(): void
    {
        Http::fake(['*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => 'no es json']]]]],
        ])]);

        $this->expectException(AiUnavailable::class);
        $this->client()->generateJson('hola', self::SCHEMA);
    }

    public function test_sin_clave_se_usa_el_cliente_falso(): void
    {
        config(['services.gemini.key' => null, 'services.gemini.fake' => false]);

        $this->assertInstanceOf(\App\Services\Ai\FakeAiClient::class, app(\App\Services\Ai\AiClient::class));
    }
}
