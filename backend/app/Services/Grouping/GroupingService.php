<?php

namespace App\Services\Grouping;

use App\Models\GroupProposal;
use App\Models\Section;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Ai\AiUnavailable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;

/**
 * Arma una propuesta de grupos en dos pasos:
 * 1. El sistema fija dónde va cada estudiante de compromiso alto y bajo
 *    (regla dura: así ningún grupo concentra a los que no trabajan).
 * 2. La IA ubica al resto según habilidades, horarios y metas, elige al líder
 *    y explica cada grupo.
 * El validador revisa todo; si la IA falla dos veces se usa el reparto sin IA.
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
        $students = array_map(fn ($p) => [
            'code' => $p['code'],
            'level' => $p['engagement'],
            'preferred_role' => $p['preferred_role'],
        ], $profiles);
        $anchors = $this->fallback->anchors($students, $size);
        $prompt = $this->prompt($profiles, $anchors, $codes);

        try {
            for ($attempt = 1; $attempt <= 2; $attempt++) {
                $result = $this->ai->generateJson($prompt, self::SCHEMA);
                $errors = [
                    ...$this->validator->validate($result, $codes, $size, $levels),
                    ...$this->anchorErrors($result, $anchors),
                ];
                if ($errors === []) {
                    return [$result, 'ai'];
                }
                Log::info('Propuesta de la IA rechazada por el validador', ['intento' => $attempt, 'errores' => $errors]);
                $prompt .= "\n\nTu respuesta anterior tenía estos errores, corrígelos:\n- ".implode("\n- ", $errors);
            }
        } catch (AiUnavailable $e) {
            Log::info('IA no disponible al armar grupos', ['motivo' => $e->getMessage()]);
        }

        return [$this->fallback->group($students, $size), 'fallback'];
    }

    /** Los estudiantes fijos deben quedar en su grupo. */
    private function anchorErrors(array $result, array $anchors): array
    {
        $errors = [];
        foreach ($anchors as $i => $fixed) {
            $members = $result['groups'][$i]['members'] ?? [];
            foreach (array_diff($fixed, $members) as $code) {
                $errors[] = "{$code} debe quedar en el grupo ".($i + 1).'.';
            }
        }

        return $errors;
    }

    private function prompt(array $profiles, array $anchors, array $codes): string
    {
        $k = count($anchors);
        $n = count($codes);
        $base = intdiv($n, $k);
        $extra = $n % $k;

        // Tamaño objetivo de cada grupo: los que tienen más fijos reciben el cupo extra.
        $order = array_keys($anchors);
        usort($order, fn ($a, $b) => count($anchors[$b]) <=> count($anchors[$a]));
        $sizes = array_fill(0, $k, $base);
        foreach (array_slice($order, 0, $extra) as $i) {
            $sizes[$i]++;
        }

        $plan = [
            'groups' => array_map(fn ($i) => ['group' => $i + 1, 'size' => $sizes[$i], 'fixed' => $anchors[$i]], array_keys($anchors)),
            'free' => array_values(array_diff($codes, array_merge(...$anchors))),
        ];
        $planJson = json_encode($plan, JSON_UNESCAPED_UNICODE);
        $json = json_encode($profiles, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

        return <<<TXT
        Eres asistente de un docente universitario y debes completar {$k} grupos de trabajo.

        El sistema ya ubicó a los estudiantes "fixed" para equilibrar el compromiso: NO los
        muevas. Tu tarea es repartir a los estudiantes "free" entre los grupos hasta que cada
        grupo tenga exactamente su "size". Responde los grupos en el mismo orden del plan y
        cada código una sola vez. Plan:
        {$planJson}

        Al ubicar a los "free", busca en orden de importancia:
        1. Complementar habilidades ("skills") y roles preferidos ("preferred_role").
        2. Que los integrantes compartan horarios ("availability": lun..sab con m = mañana,
           t = tarde, n = noche).
        3. Considerar la meta ("goal": pass, grade, learn) y lo que cuentan en "about".

        Para cada grupo elige un líder (de preferencia quien prefiere el rol "lead"); el líder
        no puede tener "engagement" = "low" si en el grupo hay alguien que no lo tenga.
        En "reason" escribe una o dos frases en español sobre por qué funciona el grupo
        (habilidades y horarios en común), sin mencionar códigos ni el compromiso de nadie.

        Estudiantes:
        {$json}
        TXT;
    }
}
