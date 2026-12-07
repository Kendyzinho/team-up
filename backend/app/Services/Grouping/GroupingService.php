<?php

namespace App\Services\Grouping;

use App\Models\GroupProposal;
use App\Models\Section;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiUnavailable;
use Illuminate\Support\Collection;

/**
 * Arma una propuesta de grupos: la IA propone, el validador revisa, se pide
 * una corrección si falla y, si vuelve a fallar, se usa el reparto sin IA.
 */
class GroupingService
{
    private const SCHEMA = [
        'type' => 'OBJECT',
        'properties' => [
            'groups' => [
                'type' => 'ARRAY',
                'items' => [
                    'type' => 'OBJECT',
                    'properties' => [
                        'members' => ['type' => 'ARRAY', 'items' => ['type' => 'STRING']],
                        'leader' => ['type' => 'STRING'],
                        'reason' => ['type' => 'STRING'],
                    ],
                    'required' => ['members', 'leader', 'reason'],
                ],
            ],
        ],
        'required' => ['groups'],
    ];

    public function __construct(
        private AiClient $ai,
        private ProfilePayload $payload,
        private ProposalValidator $validator,
        private FallbackGrouper $fallback,
    ) {
    }

    /** Inscritos de la sección que todavía no tienen grupo en ella. */
    public function unassigned(Section $section): Collection
    {
        return $section->students()
            ->whereDoesntHave('groups', fn ($q) => $q->where('section_id', $section->id))
            ->orderBy('users.id')
            ->get();
    }

    public function propose(Section $section, int $size, User $teacher): GroupProposal
    {
        ['codes' => $codes, 'profiles' => $profiles] = $this->payload->build($this->unassigned($section));
        $codeList = array_keys($codes);
        $levels = array_column($profiles, 'engagement', 'code');

        [$proposal, $source] = $this->ask($profiles, $codeList, $levels, $size);

        $section->groupProposals()->where('status', 'draft')->update(['status' => 'discarded']);

        return $section->groupProposals()->create([
            'created_by' => $teacher->id,
            'group_size' => $size,
            'source' => $source,
            'status' => 'draft',
            'payload' => ['groups' => array_map(fn (array $g) => [
                'members' => array_map(fn ($c) => $codes[$c], $g['members']),
                'leader' => $codes[$g['leader']],
                'reason' => $g['reason'],
            ], $proposal['groups'])],
        ]);
    }

    /** @return array{0: array, 1: string} */
    private function ask(array $profiles, array $codes, array $levels, int $size): array
    {
        $prompt = $this->prompt($profiles, $levels, $size);

        try {
            for ($attempt = 1; $attempt <= 2; $attempt++) {
                $result = $this->ai->generateJson($prompt, self::SCHEMA);
                $errors = $this->validator->validate($result, $codes, $size, $levels);
                if ($errors === []) {
                    return [$result, 'ai'];
                }
                $prompt .= "\n\nTu respuesta anterior tenía estos errores, corrígelos:\n- ".implode("\n- ", $errors);
            }
        } catch (AiUnavailable) {
            // Se usa el reparto sin IA.
        }

        $students = array_map(fn ($p) => [
            'code' => $p['code'],
            'level' => $p['engagement'],
            'preferred_role' => $p['preferred_role'],
        ], $profiles);

        return [$this->fallback->group($students, $size), 'fallback'];
    }

    private function prompt(array $profiles, array $levels, int $size): string
    {
        $n = count($profiles);
        $k = (int) ceil($n / $size);
        $json = json_encode($profiles, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        ['min_high' => $minHigh, 'max_low' => $maxLow] = ProposalValidator::limits($levels, $k);
        $counts = array_count_values($levels);
        $high = $counts['high'] ?? 0;
        $low = $counts['low'] ?? 0;

        return <<<TXT
        Eres asistente de un docente universitario y debes formar grupos de trabajo.
        TAMAÑO: {$size}
        Reparte a los {$n} estudiantes en exactamente {$k} grupos. Cada grupo debe tener
        {$size} integrantes o uno menos si la división no es exacta. Cada código aparece una
        sola vez y solo puedes usar los códigos de la lista.

        REGLAS OBLIGATORIAS de compromiso ("engagement": high, medium, low, none = sin datos).
        Hay {$high} estudiantes "high" y {$low} "low". Por eso CADA grupo debe tener
        al menos {$minHigh} "high" y como máximo {$maxLow} "low". El líder de un grupo no puede
        ser "low" si en ese grupo hay alguien que no lo sea. Revisa estas cuentas grupo por
        grupo antes de responder.

        Criterios para decidir dentro de esas reglas, en orden de importancia:
        1. Repartir parejo a los "high" y a los "low" entre todos los grupos.
        2. Complementar habilidades ("skills") y roles preferidos ("preferred_role").
        3. Que los integrantes compartan horarios ("availability": lun..sab con m = mañana,
           t = tarde, n = noche).
        4. Considerar la meta ("goal": pass, grade, learn) y lo que cuentan en "about".

        Para cada grupo indica el líder (de preferencia quien prefiere el rol "lead") y en
        "reason" una o dos frases en español que expliquen por qué funciona el grupo, sin
        mencionar los códigos y sin decir el nivel de compromiso de nadie.

        Estudiantes:
        {$json}
        TXT;
    }
}
