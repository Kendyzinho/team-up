<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreApplicationRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\Group;
use App\Models\GroupMember;
use App\Notifications\ApplicationReceived;
use App\Notifications\ApplicationStatusChanged;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ApplicationController extends Controller
{
    public function store(StoreApplicationRequest $request, Group $group): JsonResponse
    {
        $user = $request->user();
        $group->loadCount('members');

        SectionRules::ensureCanSelfOrganize($group->section, $user, 'group');

        if ($group->status !== 'open' || $group->members_count >= $group->max_members) {
            throw ValidationException::withMessages([
                'group' => ['Este grupo no tiene cupos disponibles.'],
            ]);
        }

        $alreadyInSection = GroupMember::query()
            ->where('user_id', $user->id)
            ->whereHas('group', fn ($query) => $query->where('section_id', $group->section_id))
            ->exists();

        if ($alreadyInSection) {
            throw ValidationException::withMessages([
                'group' => ['Ya perteneces a un grupo en esta sección.'],
            ]);
        }

        $pendingExists = Application::query()
            ->where('group_id', $group->id)
            ->where('user_id', $user->id)
            ->where('status', Application::STATUS_PENDING)
            ->exists();

        if ($pendingExists) {
            throw ValidationException::withMessages([
                'group' => ['Ya tienes una postulación pendiente para este grupo.'],
            ]);
        }

        $application = Application::create([
            'group_id' => $group->id,
            'user_id' => $user->id,
            'message' => $request->input('message'),
            'status' => Application::STATUS_PENDING,
        ]);

        $group->loadMissing('leader');

        if ($group->leader) {
            $group->leader->notify(new ApplicationReceived($application));
        }

        $application->load(['user', 'group.section.subject']);

        return (new ApplicationResource($application))->response()->setStatusCode(201);
    }

    public function index(Request $request, Group $group): AnonymousResourceCollection
    {
        $this->authorize('viewApplications', $group);

        $query = $group->applications()->with('user')->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        return ApplicationResource::collection($query->get());
    }

    public function myApplications(Request $request): AnonymousResourceCollection
    {
        $applications = Application::query()
            ->where('user_id', $request->user()->id)
            ->with(['group.section.subject', 'group.leader'])
            ->latest()
            ->get();

        return ApplicationResource::collection($applications);
    }

    /** Postulaciones pendientes a los grupos que lidera el usuario, para responderlas. */
    public function receivedApplications(Request $request): AnonymousResourceCollection
    {
        $applications = Application::query()
            ->where('status', Application::STATUS_PENDING)
            ->whereHas('group', fn ($q) => $q->where('leader_id', $request->user()->id))
            ->with(['user', 'group.section.subject'])
            ->oldest()
            ->get();
        $applications->load(['group' => fn ($q) => $q->withCount('members')->with('section.subject')]);

        return ApplicationResource::collection($applications);
    }

    public function update(Request $request, Application $application): ApplicationResource
    {
        $this->authorize('decide', $application);

        $data = $request->validate([
            'status' => ['required', Rule::in([Application::STATUS_ACCEPTED, Application::STATUS_REJECTED])],
        ]);

        if ($application->status !== Application::STATUS_PENDING) {
            throw ValidationException::withMessages([
                'status' => ['Esta postulación ya fue revisada.'],
            ]);
        }

        $group = $application->group()->withCount('members')->firstOrFail();

        if ($data['status'] === Application::STATUS_ACCEPTED) {
            if ($group->members_count >= $group->max_members) {
                throw ValidationException::withMessages([
                    'status' => ['El grupo ya no tiene cupos disponibles.'],
                ]);
            }

            $alreadyInSection = GroupMember::query()
                ->where('user_id', $application->user_id)
                ->whereHas('group', fn ($query) => $query->where('section_id', $group->section_id))
                ->exists();

            if ($alreadyInSection) {
                throw ValidationException::withMessages([
                    'status' => ['El postulante ya pertenece a un grupo en esta sección.'],
                ]);
            }

            DB::transaction(function () use ($application, $group) {
                $group->members()->create([
                    'user_id' => $application->user_id,
                    'role' => 'member',
                ]);

                $application->update([
                    'status' => Application::STATUS_ACCEPTED,
                    'reviewed_by' => auth()->id(),
                    'reviewed_at' => now(),
                ]);

                if ($group->members()->count() >= $group->max_members) {
                    $group->update(['status' => 'closed']);
                }
            });
        } else {
            $application->update([
                'status' => Application::STATUS_REJECTED,
                'reviewed_by' => auth()->id(),
                'reviewed_at' => now(),
            ]);
        }

        $application->load(['user', 'group']);
        $application->user->notify(new ApplicationStatusChanged($application));

        return new ApplicationResource($application->load('group.section.subject'));
    }

    public function cancel(Request $request, Application $application): JsonResponse
    {
        if ($application->user_id !== $request->user()->id) {
            abort(403, 'No puedes cancelar esta postulación.');
        }

        if ($application->status !== Application::STATUS_PENDING) {
            throw ValidationException::withMessages([
                'status' => ['Solo puedes cancelar postulaciones pendientes.'],
            ]);
        }

        $application->delete();

        return response()->json(['message' => 'Postulación cancelada correctamente.']);
    }
}
