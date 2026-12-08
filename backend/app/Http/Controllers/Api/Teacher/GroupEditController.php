<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\Section;
use App\Models\User;
use App\Notifications\GroupAssigned;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** El docente crea y elimina grupos, y agrega, mueve, saca y cambia al líder, en cualquier modo. */
class GroupEditController extends Controller
{
    /** Crea un grupo, vacío o con alumnos inscritos que aún no tienen grupo. */
    public function store(Request $request, Section $section): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());
        abort_unless($section->is_active, 409, 'Solo se pueden crear grupos en una sección activa.');

        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:100'],
            'max_members' => ['required', 'integer', 'min:2', 'max:10'],
            'member_ids' => ['array'],
            'member_ids.*' => ['integer', 'distinct'],
            'leader_id' => ['nullable', 'integer'],
        ]);
        $memberIds = array_values($data['member_ids'] ?? []);

        if (count($memberIds) > $data['max_members']) {
            throw ValidationException::withMessages(['member_ids' => ['Hay más alumnos seleccionados que cupos en el grupo.']]);
        }
        $leaderId = $data['leader_id'] ?? ($memberIds[0] ?? null);
        if ($leaderId !== null && ! in_array($leaderId, $memberIds, true)) {
            throw ValidationException::withMessages(['leader_id' => ['El líder debe ser uno de los alumnos del grupo.']]);
        }

        $name = trim($data['name'] ?? '') ?: $this->nextName($section);
        if (Group::where('section_id', $section->id)->where('name', $name)->exists()) {
            throw ValidationException::withMessages(['name' => ['Ya existe un grupo con ese nombre en la sección.']]);
        }

        $members = User::whereIn('id', $memberIds)->get();
        foreach ($members as $user) {
            if (! SectionRules::isEnrolled($section, $user)) {
                throw ValidationException::withMessages(['member_ids' => ["{$user->name} no está inscrito en esta sección."]]);
            }
            if ($this->hasGroupIn($section, $user)) {
                throw ValidationException::withMessages(['member_ids' => ["{$user->name} ya tiene grupo en esta sección."]]);
            }
        }
        if ($members->count() !== count($memberIds)) {
            throw ValidationException::withMessages(['member_ids' => ['Hay alumnos que no existen.']]);
        }

        $group = DB::transaction(function () use ($section, $name, $data, $leaderId, $memberIds) {
            $group = Group::create([
                'section_id' => $section->id,
                'leader_id' => $leaderId,
                'name' => $name,
                'max_members' => $data['max_members'],
                // En formación asignada los alumnos no postulan: el grupo nace cerrado.
                'status' => $section->group_mode === 'assigned' ? 'closed' : 'open',
            ]);
            foreach ($memberIds as $id) {
                $group->members()->create(['user_id' => $id, 'role' => $id === $leaderId ? 'leader' : 'member']);
            }

            return $group;
        });

        $subject = $section->subject?->name;
        foreach ($members as $user) {
            $user->notify(new GroupAssigned($group, "El docente te asignó al {$group->name} de {$subject}."));
        }

        return response()->json(['message' => 'Grupo creado.', 'group_id' => $group->id], 201);
    }

    /** Elimina el grupo; sus integrantes quedan sin grupo y reciben un aviso. */
    public function destroy(Request $request, Group $group): JsonResponse
    {
        SectionRules::ensureTeaches($group->section, $request->user());
        $members = $group->members()->with('user')->get()->pluck('user')->filter();
        $name = $group->name;

        $group->delete();
        foreach ($members as $user) {
            $user->notify(new GroupAssigned(null, "El docente eliminó el grupo {$name}; quedaste sin grupo."));
        }

        return response()->json(['message' => 'Grupo eliminado.']);
    }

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
        if ($this->hasGroupIn($group->section, $user)) {
            throw ValidationException::withMessages(['user_id' => ['El alumno ya tiene grupo en esta sección.']]);
        }
        $this->ensureCapacity($group);
    }

    private function hasGroupIn(Section $section, User $user): bool
    {
        return GroupMember::where('user_id', $user->id)
            ->whereHas('group', fn ($q) => $q->where('section_id', $section->id))
            ->exists();
    }

    /** Primer "Grupo N" libre de la sección. */
    private function nextName(Section $section): string
    {
        $n = Group::where('section_id', $section->id)->count() + 1;
        while (Group::where('section_id', $section->id)->where('name', "Grupo {$n}")->exists()) {
            $n++;
        }

        return "Grupo {$n}";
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
