<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\GroupProposal;
use App\Models\Section;
use App\Models\User;
use App\Notifications\GroupAssigned;
use App\Services\EngagementIndex;
use App\Services\Grouping\GroupingService;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProposalController extends Controller
{
    public function __construct(private GroupingService $grouping, private EngagementIndex $engagement)
    {
    }

    public function store(Request $request, Section $section): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());
        $data = $request->validate([
            'group_size' => ['required', 'integer', 'between:2,8'],
            // Alumnos de "Sin grupo" en el borrador del tablero (opcional).
            'user_ids' => ['nullable', 'array'],
            'user_ids.*' => ['integer', 'distinct'],
        ]);

        // La IA se usa en ambas formaciones: en libre ayuda a repartir a los que quedaron sueltos.
        $userIds = isset($data['user_ids']) ? array_values($data['user_ids']) : null;
        $count = $userIds === null
            ? $this->grouping->unassigned($section)->count()
            : $section->students()->whereIn('users.id', $userIds)->count();
        abort_if($count < 2, 409, 'Se necesitan al menos 2 alumnos sin grupo para armar grupos.');

        $proposal = $this->grouping->propose($section, $data['group_size'], $request->user(), $userIds);

        return response()->json(['data' => $this->present($proposal)], 201);
    }

    public function show(Request $request, GroupProposal $proposal): JsonResponse
    {
        SectionRules::ensureTeaches($proposal->section, $request->user());

        return response()->json(['data' => $this->present($proposal)]);
    }

    public function move(Request $request, GroupProposal $proposal): JsonResponse
    {
        SectionRules::ensureTeaches($proposal->section, $request->user());
        abort_unless($proposal->status === 'draft', 409, 'La propuesta ya no se puede editar.');

        $groups = $proposal->payload['groups'];
        $data = $request->validate([
            'user_id' => ['required', 'integer'],
            'to_group' => ['required', 'integer', 'min:0', 'max:'.(count($groups) - 1)],
        ]);

        $from = collect($groups)->search(fn ($g) => in_array($data['user_id'], $g['members'], true));
        abort_if($from === false, 422, 'Ese alumno no está en la propuesta.');

        if ($from !== $data['to_group']) {
            $groups[$from]['members'] = array_values(array_diff($groups[$from]['members'], [$data['user_id']]));
            if ($groups[$from]['leader'] === $data['user_id']) {
                $groups[$from]['leader'] = $groups[$from]['members'][0] ?? null;
            }
            $groups[$data['to_group']]['members'][] = $data['user_id'];
            $groups[$data['to_group']]['leader'] ??= $data['user_id'];
            $proposal->update(['payload' => ['groups' => $groups]]);
        }

        return response()->json(['data' => $this->present($proposal)]);
    }

    public function confirm(Request $request, GroupProposal $proposal): JsonResponse
    {
        $section = $proposal->section;
        SectionRules::ensureTeaches($section, $request->user());
        abort_unless($proposal->status === 'draft', 409, 'Esta propuesta ya fue confirmada o descartada.');

        $groups = array_values(array_filter($proposal->payload['groups'], fn ($g) => $g['members'] !== []));
        $ids = collect($groups)->flatMap(fn ($g) => $g['members']);
        $available = $this->grouping->unassigned($section)->pluck('id');
        abort_if($ids->diff($available)->isNotEmpty(), 409, 'La sección cambió desde que se armó la propuesta. Pide otra propuesta.');

        $created = DB::transaction(function () use ($groups, $section, $proposal) {
            $next = Group::where('section_id', $section->id)->count() + 1;
            $created = [];
            foreach ($groups as $g) {
                while (Group::where('section_id', $section->id)->where('name', 'Grupo '.$next)->exists()) {
                    $next++;
                }
                $group = Group::create([
                    'section_id' => $section->id,
                    'leader_id' => $g['leader'],
                    'name' => 'Grupo '.$next++,
                    'description' => $g['reason'] ?: null,
                    'max_members' => max($proposal->group_size, count($g['members'])),
                    'status' => 'closed',
                ]);
                foreach ($g['members'] as $userId) {
                    $group->members()->create([
                        'user_id' => $userId,
                        'role' => $userId === $g['leader'] ? 'leader' : 'member',
                    ]);
                }
                $created[] = $group;
            }
            $proposal->update(['status' => 'confirmed']);

            return $created;
        });

        foreach ($created as $group) {
            $group->load('members.user', 'section.subject');
            foreach ($group->members as $member) {
                $member->user->notify(new GroupAssigned(
                    $group,
                    sprintf('El docente te asignó al %s de %s.', $group->name, $group->section->subject->name),
                ));
            }
        }

        return response()->json(['data' => $this->present($proposal->fresh())]);
    }

    private function present(GroupProposal $proposal): array
    {
        $groups = $proposal->payload['groups'];
        $users = User::with('skills', 'profile')->whereIn('id', collect($groups)->flatMap(fn ($g) => $g['members']))->get()->keyBy('id');
        $index = $this->engagement->forMany($users->values());

        return [
            'id' => $proposal->id,
            'section_id' => $proposal->section_id,
            'group_size' => $proposal->group_size,
            'source' => $proposal->source,
            'status' => $proposal->status,
            'groups' => array_map(fn (array $g) => [
                'leader_id' => $g['leader'],
                'reason' => $g['reason'],
                'members' => array_map(fn (int $id) => [
                    'id' => $id,
                    'name' => $users[$id]->name,
                    'skills' => $users[$id]->skills->pluck('name')->values(),
                    'preferred_role' => $users[$id]->profile?->preferred_role,
                    'engagement' => $index[$id],
                ], $g['members']),
            ], $groups),
        ];
    }
}
