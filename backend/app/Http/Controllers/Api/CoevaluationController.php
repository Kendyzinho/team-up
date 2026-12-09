<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePeerEvaluationRequest;
use App\Models\CoevaluationRound;
use App\Models\Group;
use App\Models\PeerEvaluation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Coevaluación vista por el estudiante. Nunca muestra quién lo evaluó. */
class CoevaluationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $groups = $user->groups()->with('members.user', 'section.subject')->get()->keyBy('section_id');

        $rounds = CoevaluationRound::query()
            ->whereIn('section_id', $groups->keys())
            ->whereNull('closed_at')
            ->where('closes_at', '>', now())
            ->get();

        return response()->json([
            'data' => $rounds->map(function (CoevaluationRound $round) use ($groups, $user) {
                $group = $groups[$round->section_id];
                $done = PeerEvaluation::where('round_id', $round->id)
                    ->where('evaluator_id', $user->id)
                    ->pluck('evaluated_id');
                $mates = $group->members->pluck('user')->reject(fn ($u) => $u->id === $user->id);

                return [
                    'round_id' => $round->id,
                    'closes_at' => $round->closes_at->toIso8601String(),
                    'subject' => $group->section->subject->name,
                    'section' => $group->section->code,
                    'group' => $group->name,
                    'pending' => $mates->reject(fn ($u) => $done->contains($u->id))->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])->values(),
                    'done' => $mates->filter(fn ($u) => $done->contains($u->id))->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])->values(),
                ];
            })->values(),
        ]);
    }

    public function store(StorePeerEvaluationRequest $request, CoevaluationRound $round): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        if (! $round->isOpen()) {
            throw ValidationException::withMessages(['round' => ['Esta coevaluación ya está cerrada.']]);
        }
        if ((int) $data['evaluated_id'] === $user->id) {
            throw ValidationException::withMessages(['evaluated_id' => ['No puedes evaluarte a ti mismo.']]);
        }

        $group = Group::query()
            ->where('section_id', $round->section_id)
            ->whereHas('members', fn ($q) => $q->where('user_id', $user->id))
            ->whereHas('members', fn ($q) => $q->where('user_id', $data['evaluated_id']))
            ->first();

        if (! $group) {
            throw ValidationException::withMessages(['evaluated_id' => ['Solo puedes evaluar a compañeros de tu grupo.']]);
        }

        $exists = PeerEvaluation::where('round_id', $round->id)
            ->where('evaluator_id', $user->id)
            ->where('evaluated_id', $data['evaluated_id'])
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages(['evaluated_id' => ['Ya evaluaste a este compañero.']]);
        }

        PeerEvaluation::create([
            ...$data,
            'comment' => filled($data['comment'] ?? null) ? trim($data['comment']) : null,
            'round_id' => $round->id,
            'group_id' => $group->id,
            'group_name' => $group->name,
            'evaluator_id' => $user->id,
        ]);

        return response()->json(['message' => 'Evaluación registrada.'], 201);
    }
}
