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
 * El reparador corrige sus errores mecánicos (fijos movidos, repetidos, faltantes,
 * líder de compromiso bajo) y el validador revisa el resultado; si la IA no responde
 * o falla dos veces en lo que no se puede corregir, se usa el reparto sin IA.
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
        private ProposalRepairer $repairer,
        private ScheduleSummary $schedule,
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

    /**
     * @param  list<int>|null  $userIds  Alumnos a repartir (los de "Sin grupo" en el tablero
     *                                   del docente); si no se indican, los que no tienen grupo.
     */
    public function propose(Section $section, int $size, User $teacher, ?array $userIds = null): GroupProposal
    {
        $students = $userIds === null
            ? $this->unassigned($section)
            : $section->students()->whereIn('users.id', $userIds)->orderBy('users.id')->get();
        ['codes' => $codes, 'profiles' => $profiles] = $this->payload->build($students);
        $names = $this->displayNames($students, $codes);
        $availability = array_column($profiles, 'availability', 'code');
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
                'reason' => $this->reason($g, $availability, $names),
            ], $proposal['groups'])],
        ]);
    }

    /**
     * Nombre con que aparece cada código en los motivos: el nombre de pila, o el
     * nombre completo si otro alumno de la lista tiene el mismo nombre de pila.
     *
     * @return array<string, string> Código => nombre.
     */
    private function displayNames(Collection $students, array $codes): array
    {
        $byId = $students->keyBy('id');
        $first = fn (User $u) => strtok($u->name, ' ');
        $repeated = array_filter(array_count_values($students->map($first)->all()), fn ($n) => $n > 1);

        return array_map(function (int $id) use ($byId, $first, $repeated) {
            $user = $byId[$id];

            return isset($repeated[$first($user)]) ? $user->name : $first($user);
        }, $codes);
    }

    /**
     * Motivo del grupo: horario y líder los escribe el sistema (son datos que se
     * pueden comprobar); la IA solo aporta la frase de qué cubre cada integrante.
     */
    private function reason(array $group, array $availability, array $names): string
    {
        $schedule = $this->schedule->describe(array_map(fn ($c) => $availability[$c] ?? [], $group['members']));
        $leader = 'Lidera '.($names[$group['leader']] ?? $group['leader']).'.';
        $contribution = $this->withNames(trim($group['reason'] ?? ''), $names);
        if ($contribution !== '' && ! str_ends_with($contribution, '.')) {
            $contribution .= '.';
        }

        return trim("{$schedule} {$leader} ".ucfirst($contribution));
    }

    /** Cambia los códigos (A3) del motivo por nombres; la IA nunca ve los nombres. */
    private function withNames(string $reason, array $names): string
    {
        return preg_replace_callback('/\bA\d+\b/', fn ($m) => $names[$m[0]] ?? $m[0], $reason);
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
        $sizes = $this->sizes($anchors, count($codes));
        $prompt = $this->prompt($profiles, $anchors, $sizes, $codes);

        try {
            for ($attempt = 1; $attempt <= 2; $attempt++) {
                $raw = $this->ai->generateJson($prompt, self::SCHEMA);
                $result = $this->repairer->repair($raw, $students, $anchors, $sizes);
                if ($result !== $raw) {
                    Log::info('Propuesta de la IA corregida por el sistema', ['intento' => $attempt]);
                }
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

    /** Tamaño objetivo de cada grupo: los que tienen más fijos reciben el cupo extra. */
    private function sizes(array $anchors, int $n): array
    {
        $k = count($anchors);
        $order = array_keys($anchors);
        usort($order, fn ($a, $b) => count($anchors[$b]) <=> count($anchors[$a]));
        $sizes = array_fill(0, $k, intdiv($n, $k));
        foreach (array_slice($order, 0, $n % $k) as $i) {
            $sizes[$i]++;
        }

        return $sizes;
    }

    private function prompt(array $profiles, array $anchors, array $sizes, array $codes): string
    {
        $k = count($anchors);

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
        En "reason" escribe UNA frase en español de máximo 25 palabras sobre cómo se
        complementa el grupo: menciona solo la habilidad que más aporta cada integrante
        (no copies su lista completa), nombrándolos solo por su código (por ejemplo
        "A7 cubre Backend, A12 Testing y A3 Documentación"). No hables de horarios
        ni de quién lidera (el sistema los agrega), escribe las habilidades tal como
        aparecen en "skills" (con tildes, por ejemplo "Diseño UI/UX" o "Gestión de
        proyectos"), no inventes datos que no estén en los perfiles y no menciones el
        compromiso ("engagement") de nadie.

        Estudiantes:
        {$json}
        TXT;
    }
}
