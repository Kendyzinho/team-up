<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Notifications\GroupAssigned;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** El docente agrega, mueve, saca y cambia al líder, en cualquier modo. */
class GroupEditController extends Controller
{
    public function add(Request $request, Group $group): JsonResponse
    {
        SectionRules::ensureTeaches($group->section, $request->user());
        $user = User::findOrFail($request->validate(['user_id' => ['required', 'integer']])['user_id']);

        $this->ensureCanJoin($group, $user);
        $group->members()->create(['user_id' => $user->id, 'role' => 'member']);
        $user->notify(new GroupAssigned($group, "El docente te agregó al grupo {$group->name}."));

        return $this->ok($group);
    }

    public function move(Request $request, Group $group, User $user): JsonResponse
    {
        SectionRules::ensureTeaches($group->section, $request->user());
        $target = Group::findOrFail($request->validate(['to_group_id' => ['required', 'integer']])['to_group_id']);

        $this->ensureMember($group, $user);
        if ($target->section_id !== $group->section_id || $target->is($group)) {
            throw ValidationException::withMessages(['to_group_id' => ['Elige otro grupo de la misma sección.']]);
        }
        $this->ensureCapacity($target);

        DB::transaction(function () use ($group, $target, $user) {
            $this->detach($group, $user);
            $target->members()->create(['user_id' => $user->id, 'role' => 'member']);
        });
        $user->notify(new GroupAssigned($target, "El docente te movió al grupo {$target->name}."));

        return $this->ok($target);
    }

    public function remove(Request $request, Group $group, User $user): JsonResponse
    {
        SectionRules::ensureTeaches($group->section, $request->user());
        $this->ensureMember($group, $user);

        DB::transaction(fn () => $this->detach($group, $user));
        $user->notify(new GroupAssigned($group, "El docente te sacó del grupo {$group->name}."));

        return $this->ok($group);
    }

    public function leader(Request $request, Group $group): JsonResponse
    {
        SectionRules::ensureTeaches($group->section, $request->user());
        $user = User::findOrFail($request->validate(['user_id' => ['required', 'integer']])['user_id']);
        $this->ensureMember($group, $user);

        DB::transaction(function () use ($group, $user) {
            $group->members()->update(['role' => 'member']);
            $group->members()->where('user_id', $user->id)->update(['role' => 'leader']);
            $group->update(['leader_id' => $user->id]);
        });
        $user->notify(new GroupAssigned($group, "El docente te nombró líder del grupo {$group->name}."));

        return $this->ok($group);
    }

    /** Saca al alumno; si era líder, el integrante más antiguo pasa a serlo. */
    private function detach(Group $group, User $user): void
    {
        $group->members()->where('user_id', $user->id)->delete();

        if ($group->leader_id === $user->id) {
            $heir = $group->members()->orderBy('joined_at')->orderBy('id')->first();
            $heir?->update(['role' => 'leader']);
            $group->update(['leader_id' => $heir?->user_id]);
        }
    }

    private function ensureCanJoin(Group $group, User $user): void
    {
        if (! SectionRules::isEnrolled($group->section, $user)) {
            throw ValidationException::withMessages(['user_id' => ['El alumno no está inscrito en esta sección.']]);
        }
        $hasGroup = GroupMember::where('user_id', $user->id)
            ->whereHas('group', fn ($q) => $q->where('section_id', $group->section_id))
            ->exists();
        if ($hasGroup) {
            throw ValidationException::withMessages(['user_id' => ['El alumno ya tiene grupo en esta sección.']]);
        }
        $this->ensureCapacity($group);
    }

    private function ensureCapacity(Group $group): void
    {
        if ($group->members()->count() >= $group->max_members) {
            throw ValidationException::withMessages(['group' => ["El grupo {$group->name} no tiene cupo."]]);
        }
    }

    private function ensureMember(Group $group, User $user): void
    {
        if (! $group->members()->where('user_id', $user->id)->exists()) {
            throw ValidationException::withMessages(['user_id' => ['El alumno no pertenece a este grupo.']]);
        }
    }

    private function ok(Group $group): JsonResponse
    {
        return response()->json(['message' => 'Grupo actualizado.', 'group_id' => $group->id]);
    }
}
