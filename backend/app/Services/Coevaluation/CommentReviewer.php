<?php

namespace App\Services\Coevaluation;

use App\Models\CoevaluationRound;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiUnavailable;

/**
 * Revisa con IA, en una sola consulta, si algún comentario contradice su
 * nota. Se envían solo id, nota y comentario: sin nombres.
 */
class CommentReviewer
{
    private const SCHEMA = [
        'type' => 'OBJECT',
        'properties' => [
            'flags' => [
                'type' => 'ARRAY',
                'items' => [
                    'type' => 'OBJECT',
                    'properties' => [
                        'id' => ['type' => 'INTEGER'],
                        'reason' => ['type' => 'STRING'],
                    ],
                    'required' => ['id', 'reason'],
                ],
            ],
        ],
        'required' => ['flags'],
    ];

    public function __construct(private AiClient $ai)
    {
    }

    /** @return bool true si la revisión se completó. */
    public function review(CoevaluationRound $round): bool
    {
        $evaluations = $round->evaluations()->whereNotNull('comment')->whereNull('annulled_at')->get();

        if ($evaluations->isEmpty()) {
            $round->update(['ai_reviewed_at' => now()]);

            return true;
        }

        $items = $evaluations->map(fn ($e) => [
            'id' => $e->id,
            'score' => $e->score,
            'comment' => $e->comment,
        ])->values();

        $prompt = <<<'TXT'
        Eres revisor de una coevaluación universitaria. Cada estudiante evaluó a un compañero
        con una nota de 1 (muy malo) a 5 (excelente) y un comentario.
        Marca SOLO las evaluaciones donde el comentario contradice claramente la nota:
        por ejemplo, una nota de 1 o 2 con un comentario elogioso, o un 5 con un comentario
        que describe que el compañero no trabajó. No marques críticas coherentes con la nota.
        En "reason" explica en una frase breve, en español, por qué no calzan.
        Evaluaciones:
        TXT;

        try {
            $result = $this->ai->generateJson($prompt."\n".$items->toJson(JSON_UNESCAPED_UNICODE), self::SCHEMA);
        } catch (AiUnavailable) {
            return false;
        }

        $valid = $evaluations->keyBy('id');
        foreach ($result['flags'] ?? [] as $flag) {
            $evaluation = $valid->get($flag['id'] ?? null);
            if ($evaluation) {
                $evaluation->update(['ai_flag' => mb_substr((string) ($flag['reason'] ?? 'Comentario y nota no calzan.'), 0, 250)]);
            }
        }

        $round->update(['ai_reviewed_at' => now()]);

        return true;
    }
}
