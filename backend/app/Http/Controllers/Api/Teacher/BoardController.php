<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\Section;
use App\Models\User;
use App\Notifications\GroupAssigned;
use App\Services\EngagementIndex;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Tablero de grupos del docente. El docente arma un borrador (arrastrar, crear,
 * disolver, IA) y lo guarda de una vez: aquí se aplican las diferencias en una
 * transacción y solo se avisa a los alumnos cuyo grupo cambió.
 */
class BoardController extends Controller
{
    public function __construct(private EngagementIndex $engagement)
    {
    }

    public function show(Request $request, Section $section): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());

        return response()->json(['data' => $this->board($section)]);
    }

    public function save(Request $request, Section $section): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());
        abort_unless($section->is_active, 409, 'Solo se pueden editar los grupos de una sección activa.');

        $data = $request->validate([
            'version' => ['required', 'string'],
            'groups' => ['present', 'array'],
            'groups.*.id' => ['nullable', 'integer'],
            'groups.*.name' => ['required', 'string', 'max:100'],
            'groups.*.max_members' => ['required', 'integer', 'min:2', 'max:10'],
            'groups.*.leader_id' => ['nullable', 'integer'],
            'groups.*.description' => ['nullable', 'string', 'max:1000'],
            'groups.*.member_ids' => ['present', 'array'],
            'groups.*.member_ids.*' => ['integer'],
        ]);

        // Si alguien cambió los grupos mientras el docente editaba, no se pisa ese cambio.
        abort_if(
            $data['version'] !== $this->version($section),
            409,
            'Los grupos cambiaron mientras editabas (por ejemplo, un alumno se unió a uno). Recarga para ver los cambios.',
        );

        $this->validateDraft($section, $data['groups']);

        $before = $this->assignments($section);
        $section->load('subject');

        DB::transaction(function () use ($section, $data) {
            $keep = array_filter(array_column($data['groups'], 'id'));
            $section->groups()->whereNotIn('id', $keep)->get()->each->delete();

            $students = User::with('profile')->whereIn('id', collect($data['groups'])->flatMap(fn ($g) => $g['member_ids']))->get()->keyBy('id');
            $index = $this->engagement->forMany($students->values());

            foreach ($data['groups'] as $g) {
                $members = array_values(array_unique($g['member_ids']));
                $leaderId = $g['leader_id'] ?? null;
                if ($leaderId === null || ! in_array($leaderId, $members, true)) {
                    $leaderId = $this->pickLeader($members, $students, $index);
                }

                $group = isset($g['id']) ? $section->groups()->findOrFail($g['id']) : new Group(['section_id' => $section->id]);
                $group->fill([
                    'name' => trim($g['name']),
                    'max_members' => max($g['max_members'], count($members)),
                    'leader_id' => $leaderId,
                    'description' => array_key_exists('description', $g) ? $g['description'] : $group->description,
                ]);
                if (! $group->exists) {
                    // En formación asignada los alumnos no postulan: el grupo nace cerrado.
                    $group->status = $section->group_mode === 'assigned' ? 'closed' : 'open';
                }
                $group->save();

                $group->members()->whereNotIn('user_id', $members)->delete();
                $current = $group->members()->pluck('user_id')->all();
                foreach (array_diff($members, $current) as $userId) {
                    // Si venía de otro grupo de la sección, se lo saca de allá primero.
                    $section->groups()->whereKeyNot($group->id)->get()
                        ->each(fn (Group $other) => $other->members()->where('user_id', $userId)->delete());
                    $group->members()->create(['user_id' => $userId, 'role' => 'member']);
                }
                $group->members()->update(['role' => 'member']);
                if ($leaderId !== null) {
                    $group->members()->where('user_id', $leaderId)->update(['role' => 'leader']);
                }
            }
        });

        $this->notifyChanges($section, $before, $this->assignments($section));

        return response()->json(['message' => 'Grupos guardados.', 'data' => $this->board($section->fresh())]);
    }

    /** Estado del tablero: grupos con sus integrantes y la versión para detectar cambios ajenos. */
    private function board(Section $section): array
    {
        $groups = $section->groups()->with('members')->orderBy('id')->get();

        // Si hay una coevaluación abierta, el tablero avisa que cambiar los grupos cambia a quién evalúan.
        $open = $section->coevaluationRounds()->whereNull('closed_at')->where('closes_at', '>', now())->first();

        return [
            'version' => $this->version($section),
            'open_round_closes_at' => $open?->closes_at->toIso8601String(),
            'groups' => $groups->map(fn (Group $g) => [
                'id' => $g->id,
                'name' => $g->name,
                'max_members' => $g->max_members,
                'leader_id' => $g->leader_id,
                'status' => $g->status,
                'description' => $g->description,
                'member_ids' => $g->members->pluck('user_id')->sort()->values()->all(),
            ])->values()->all(),
        ];
    }

    /** Huella de los grupos de la sección: cambia si alguien crea, edita o mueve algo. */
    private function version(Section $section): string
    {
        $groups = $section->groups()->with('members')->orderBy('id')->get()->map(fn (Group $g) => [
            $g->id, $g->name, $g->max_members, $g->leader_id, $g->members->pluck('user_id')->sort()->values()->all(),
        ]);

        return sha1(json_encode($groups));
    }

    /** Cada alumno en un solo grupo, inscrito en la sección, dentro del cupo y con nombres únicos. */
    private function validateDraft(Section $section, array $groups): void
    {
        $enrolled = $section->students()->pluck('users.id')->all();
        $existing = $section->groups()->pluck('id')->all();
        $seen = [];
        $names = [];

        foreach ($groups as $i => $g) {
            $label = trim($g['name']);
            if (isset($g['id']) && ! in_array($g['id'], $existing, true)) {
                throw ValidationException::withMessages(["groups.{$i}.id" => ['Ese grupo ya no existe. Recarga el tablero.']]);
            }
            if (isset($names[mb_strtolower($label)])) {
                throw ValidationException::withMessages(["groups.{$i}.name" => ["Hay dos grupos llamados \"{$label}\"."]]);
            }
            $names[mb_strtolower($label)] = true;

            if (count($g['member_ids']) > $g['max_members']) {
                throw ValidationException::withMessages(["groups.{$i}.member_ids" => ["{$label} tiene más integrantes que cupos."]]);
            }
            foreach ($g['member_ids'] as $userId) {
                if (! in_array($userId, $enrolled, true)) {
                    throw ValidationException::withMessages(["groups.{$i}.member_ids" => ['Hay un alumno que no está inscrito en la sección.']]);
                }
                if (isset($seen[$userId])) {
                    throw ValidationException::withMessages(["groups.{$i}.member_ids" => ['Un alumno aparece en dos grupos.']]);
                }
                $seen[$userId] = true;
            }
        }
    }

    /** Regla del líder: prefiere coordinar y no tiene compromiso bajo; si no hay, el de mayor compromiso. */
    private function pickLeader(array $members, $students, array $index): ?int
    {
        if ($members === []) {
            return null;
        }
        $notLow = array_values(array_filter($members, fn ($id) => ($index[$id]['level'] ?? 'none') !== 'low')) ?: $members;
        foreach ($notLow as $id) {
            if ($students[$id]?->profile?->preferred_role === 'lead') {
                return $id;
            }
        }
        usort($notLow, fn ($a, $b) => ($index[$b]['value'] ?? 0) <=> ($index[$a]['value'] ?? 0));

        return $notLow[0];
    }

    /** @return array<int, Group> Alumno => grupo en que está. */
    private function assignments(Section $section): array
    {
        $map = [];
        foreach ($section->groups()->with('members')->get() as $group) {
            foreach ($group->members as $member) {
                $map[$member->user_id] = $group;
            }
        }

        return $map;
    }

    /** Un aviso por alumno cuyo grupo cambió. */
    private function notifyChanges(Section $section, array $before, array $after): void
    {
        $subject = $section->subject?->name;
        $ids = array_unique([...array_keys($before), ...array_keys($after)]);

        foreach (User::whereIn('id', $ids)->get() as $user) {
            $old = $before[$user->id] ?? null;
            $new = $after[$user->id] ?? null;
            if ($old?->id === $new?->id) {
                continue;
            }
            $user->notify($new
                ? new GroupAssigned($new, "El docente te asignó al {$new->name} de {$subject}.")
                : new GroupAssigned(null, "El docente te sacó del {$old->name} de {$subject}; quedaste sin grupo."));
        }
    }
}
