<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreGroupRequest;
use App\Http\Resources\GroupResource;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\Section;
use App\Models\User;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class GroupController extends Controller
{
    public function index(Section $section): AnonymousResourceCollection
    {
        $groups = Group::query()
            ->where('section_id', $section->id)
            ->with('leader')
            ->withCount('members')
            ->orderBy('name')
            ->get();

        return GroupResource::collection($groups);
    }

    public function myGroups(Request $request): AnonymousResourceCollection
    {
        $groups = Group::query()
            ->whereHas('members', fn ($query) => $query->where('user_id', $request->user()->id))
            ->with(['leader', 'section.subject', 'section.teacher'])
            ->withCount('members')
            ->orderBy('name')
            ->get();

        return GroupResource::collection($groups);
    }

    public function show(Group $group): GroupResource
    {
        $group->load(['leader', 'section.subject', 'section.teacher', 'members.user'])
            ->loadCount(['members', 'applications']);

        return new GroupResource($group);
    }

    public function store(StoreGroupRequest $request): JsonResponse
    {
        $this->authorize('create', Group::class);

        $data = $request->validated();
        $user = $request->user();
        $section = Section::findOrFail($data['section_id']);

        if (! $section->is_active) {
            throw ValidationException::withMessages([
                'section_id' => ['La sección seleccionada no está habilitada.'],
            ]);
        }

        SectionRules::ensureCanSelfOrganize($section, $user, 'section_id');

        $alreadyInSection = GroupMember::query()
            ->where('user_id', $user->id)
            ->whereHas('group', fn ($query) => $query->where('section_id', $section->id))
            ->exists();

        if ($alreadyInSection) {
            throw ValidationException::withMessages([
                'section_id' => ['Ya perteneces a un grupo en esta sección.'],
            ]);
        }

        $nameTaken = Group::query()
            ->where('section_id', $section->id)
            ->where('name', $data['name'])
            ->exists();

        if ($nameTaken) {
            throw ValidationException::withMessages([
                'name' => ['Ya existe un grupo con ese nombre en la sección.'],
            ]);
        }

        $group = DB::transaction(function () use ($data, $user) {
            $group = Group::create([
                'section_id' => $data['section_id'],
                'leader_id' => $user->id,
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'max_members' => $data['max_members'],
                'status' => 'open',
            ]);

            $group->members()->create([
                'user_id' => $user->id,
                'role' => 'leader',
            ]);

            return $group;
        });

        $group->load(['leader', 'section.subject', 'section.teacher', 'members.user'])
            ->loadCount('members');

        return (new GroupResource($group))->response()->setStatusCode(201);
    }

    public function update(Request $request, Group $group): GroupResource
    {
        $this->authorize('update', $group);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:1000'],
            'max_members' => ['sometimes', 'integer', 'min:2', 'max:10'],
            'status' => ['sometimes', Rule::in(['open', 'closed'])],
        ]);

        if (isset($data['name'])) {
            $nameTaken = Group::query()
                ->where('section_id', $group->section_id)
                ->where('name', $data['name'])
                ->whereKeyNot($group->id)
                ->exists();

            if ($nameTaken) {
                throw ValidationException::withMessages([
                    'name' => ['Ya existe un grupo con ese nombre en la sección.'],
                ]);
            }
        }

        if (isset($data['max_members']) && $data['max_members'] < $group->members()->count()) {
            throw ValidationException::withMessages([
                'max_members' => ['El cupo no puede ser menor a la cantidad actual de integrantes.'],
            ]);
        }

        $group->update($data);

        $group->load(['leader', 'section.subject', 'section.teacher', 'members.user'])
            ->loadCount('members');

        return new GroupResource($group);
    }

    public function destroy(Group $group): JsonResponse
    {
        $this->authorize('delete', $group);
        $this->ensureNotAssigned($group, request()->user());

        $group->delete();

        return response()->json(['message' => 'Grupo eliminado correctamente.']);
    }

    public function leave(Request $request, Group $group): JsonResponse
    {
        $userId = $request->user()->id;
        $this->ensureNotAssigned($group, $request->user());

        if ($group->leader_id === $userId) {
            throw ValidationException::withMessages([
                'group' => ['Como líder debes eliminar el grupo en lugar de salir de él.'],
            ]);
        }

        $membership = $group->members()->where('user_id', $userId)->first();

        if (! $membership) {
            throw ValidationException::withMessages([
                'group' => ['No perteneces a este grupo.'],
            ]);
        }

        $membership->delete();

        return response()->json(['message' => 'Saliste del grupo correctamente.']);
    }

    public function removeMember(Group $group, User $member): JsonResponse
    {
        $this->authorize('manageMembers', $group);
        $this->ensureNotAssigned($group, request()->user());

        if ($member->id === $group->leader_id) {
            throw ValidationException::withMessages([
                'member' => ['No puedes eliminar al líder del grupo.'],
            ]);
        }

        $group->members()->where('user_id', $member->id)->delete();

        return response()->json(['message' => 'Integrante eliminado del grupo.']);
    }

    /** En formación asignada solo el docente cambia los grupos: los alumnos no salen, sacan ni eliminan. */
    private function ensureNotAssigned(Group $group, User $user): void
    {
        if (! $user->isAdmin() && $group->section?->isAssigned()) {
            throw ValidationException::withMessages([
                'group' => ['En esta sección los grupos los arma el docente. Pídele a tu docente cualquier cambio.'],
            ]);
        }
    }
}
