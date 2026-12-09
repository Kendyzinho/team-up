<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\CoevaluationRound;
use App\Models\PeerEvaluation;
use App\Models\Section;
use App\Models\User;
use App\Notifications\CoevaluationOpened;
use App\Services\Coevaluation\CommentReviewer;
use App\Services\Coevaluation\DiscrepancyDetector;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;

class CoevaluationController extends Controller
{
    public function __construct(
        private DiscrepancyDetector $discrepancies,
        private CommentReviewer $reviewer,
    )
    {
    }

    public function index(Request $request, Section $section): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());

        return response()->json([
            'data' => $section->coevaluationRounds()->withCount('evaluations')->latest()->get()
                ->map(fn (CoevaluationRound $r) => [
                    ...$this->presentRound($r),
                    // Resumen para la lista plegada: quiénes debían responder y cuántos respondieron.
                    'participants_count' => count($r->participantRows()),
                    'answered_count' => $this->completed($r),
                ]),
        ]);
    }

    public function store(Request $request, Section $section): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());
        $data = $request->validate(['days' => ['required', 'integer', 'between:1,30']]);
        abort_unless($section->is_active, 409, 'Solo se puede abrir una coevaluación en una sección activa.');

        $open = $section->coevaluationRounds()->whereNull('closed_at')->where('closes_at', '>', now())->exists();
        abort_if($open, 409, 'Ya hay una coevaluación abierta en esta sección.');

        $round = $section->coevaluationRounds()->create([
            'opened_by' => $request->user()->id,
            'closes_at' => now()->addDays($data['days'])->endOfDay(),
            'participants' => CoevaluationRound::snapshot($section),
        ]);

        $students = User::query()
            ->whereHas('groups', fn ($q) => $q->where('section_id', $section->id))
            ->get();
        Notification::send($students, new CoevaluationOpened($round));

        return response()->json(['data' => $this->presentRound($round->loadCount('evaluations'))], 201);
    }

    public function show(Request $request, CoevaluationRound $round): JsonResponse
    {
        SectionRules::ensureTeaches($round->section, $request->user());

        // Ronda vencida que nadie cerró: se cierra y se revisa una sola vez.
        if ($round->closed_at === null && $round->closes_at->isPast()) {
            $round->update(['closed_at' => $round->closes_at]);
            $this->reviewer->review($round);
        }

        $evaluations = $round->evaluations()->with(['evaluator:id,name', 'evaluated:id,name', 'group:id,name'])->orderBy('evaluated_id')->get();
        $byEvaluated = $evaluations->groupBy('evaluated_id');

        return response()->json([
            'data' => [
                ...$this->presentRound($round->loadCount('evaluations')),
                'participants' => $this->participants($round),
                'evaluations' => $evaluations->map(fn (PeerEvaluation $e) => [
                    'id' => $e->id,
                    // El nombre guardado en la evaluación: el grupo puede haberse eliminado después.
                    'group' => $e->group_name ?? $e->group?->name,
                    'evaluator' => ['id' => $e->evaluator->id, 'name' => $e->evaluator->name],
                    'evaluated' => ['id' => $e->evaluated->id, 'name' => $e->evaluated->name],
                    'contribution' => $e->contribution,
                    'deadlines' => $e->deadlines,
                    'communication' => $e->communication,
                    'score' => $e->score,
                    'comment' => $e->comment,
                    'ai_flag' => $e->ai_flag,
                    'annulled_at' => $e->annulled_at?->toIso8601String(),
                    'alerts' => array_values(array_filter([
                        $this->discrepancies->isDiscrepant($e, $byEvaluated[$e->evaluated_id]) ? 'discrepancy' : null,
                        $e->ai_flag ? 'ai_contradiction' : null,
                    ])),
                ])->values(),
            ],
        ]);
    }

    public function close(Request $request, CoevaluationRound $round): JsonResponse
    {
        SectionRules::ensureTeaches($round->section, $request->user());

        if ($round->closed_at === null) {
            $round->update(['closed_at' => now()]);
            $this->reviewer->review($round);
        }

        return response()->json(['data' => $this->presentRound($round->loadCount('evaluations'))]);
    }

    public function review(Request $request, CoevaluationRound $round): JsonResponse
    {
        SectionRules::ensureTeaches($round->section, $request->user());
        abort_if($round->isOpen(), 409, 'La coevaluación sigue abierta.');

        $ok = $this->reviewer->review($round);
        abort_unless($ok, 503, 'La IA no está disponible, intenta en un minuto.');

        return response()->json(['data' => $this->presentRound($round->fresh()->loadCount('evaluations'))]);
    }

    public function annul(Request $request, PeerEvaluation $evaluation): JsonResponse
    {
        SectionRules::ensureTeaches($evaluation->round->section, $request->user());

        $evaluation->update([
            'annulled_at' => now(),
            'annulled_by' => $request->user()->id,
        ]);

        return response()->json(['message' => 'Evaluación anulada.']);
    }

    /** Cuántos alumnos evaluaron a todos sus compañeros de grupo. */
    private function completed(CoevaluationRound $round): int
    {
        $done = $round->evaluations()->selectRaw('evaluator_id, count(*) as n')->groupBy('evaluator_id')->pluck('n', 'evaluator_id');

        return collect($round->participantRows())->filter(fn (array $p) => ($done[$p['user_id']] ?? 0) >= $p['expected'])->count();
    }

    /** Quiénes debían responder, con nombre y cuántas evaluaciones les tocaban. */
    private function participants(CoevaluationRound $round): array
    {
        $rows = $round->participantRows();
        $names = User::whereIn('id', array_column($rows, 'user_id'))->pluck('name', 'id');

        return collect($rows)->map(fn (array $p) => [
            'id' => $p['user_id'],
            'name' => $names[$p['user_id']] ?? 'Alumno eliminado',
            'group_id' => $p['group_id'],
            'group' => $p['group'],
            'expected' => $p['expected'],
        ])->sortBy('name')->values()->all();
    }

    private function presentRound(CoevaluationRound $round): array
    {
        return [
            'id' => $round->id,
            'section_id' => $round->section_id,
            'closes_at' => $round->closes_at->toIso8601String(),
            'closed_at' => $round->closed_at?->toIso8601String(),
            'is_open' => $round->isOpen(),
            'ai_reviewed_at' => $round->ai_reviewed_at?->toIso8601String(),
            'evaluations_count' => $round->evaluations_count ?? 0,
        ];
    }
}
