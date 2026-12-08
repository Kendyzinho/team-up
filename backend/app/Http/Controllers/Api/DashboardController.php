<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Datos del inicio según el rol: lo que el usuario tiene que hacer ahora. */
class DashboardController extends Controller
{
    public function student(Request $request): JsonResponse
    {
        $user = $request->user()->load(['profile', 'skills']);

        $sections = $user->enrolledSections()
            ->where('is_active', true)
            ->with(['subject', 'groups' => fn ($q) => $q->whereHas('members', fn ($m) => $m->where('user_id', $user->id))])
            ->get()
            ->sortBy(fn (Section $s) => $s->subject->name)
            ->map(function (Section $s) use ($user) {
                $group = $s->groups->first();

                return [
                    'id' => $s->id,
                    'subject_id' => $s->subject_id,
                    'subject' => $s->subject->name,
                    'subject_code' => $s->subject->code,
                    'code' => $s->code,
                    'period' => $s->period,
                    'group_mode' => $s->group_mode,
                    'group' => $group ? [
                        'id' => $group->id,
                        'name' => $group->name,
                        'is_leader' => $group->leader_id === $user->id,
                    ] : null,
                ];
            })->values();

        // Postulaciones a los grupos que lidera y que esperan respuesta.
        $received = Application::query()
            ->where('status', 'pending')
            ->whereHas('group', fn ($q) => $q->where('leader_id', $user->id))
            ->with(['user:id,name', 'group.section.subject'])
            ->latest()
            ->get()
            ->map(fn (Application $a) => [
                'id' => $a->id,
                'applicant' => $a->user->name,
                'group_id' => $a->group_id,
                'group' => $a->group->name,
                'subject' => $a->group->section?->subject?->name,
            ])->values();

        $sent = $user->applications()->where('status', 'pending')->count();

        $missing = [];
        if ($user->skills->isEmpty()) {
            $missing[] = 'habilidades';
        }
        if (! $user->profile?->preferred_role) {
            $missing[] = 'rol preferido';
        }

        return response()->json(['data' => [
            'sections' => $sections,
            'received_applications' => $received,
            'pending_sent' => $sent,
            'profile_missing' => $missing,
        ]]);
    }

    public function admin(): JsonResponse
    {
        $sections = Section::query()
            ->where('is_active', true)
            ->with(['subject', 'teacher:id,name'])
            ->withCount(['students', 'groups'])
            ->get()
            ->sortBy(fn (Section $s) => $s->subject->name)
            ->map(fn (Section $s) => [
                'id' => $s->id,
                'subject' => $s->subject->name,
                'subject_code' => $s->subject->code,
                'code' => $s->code,
                'period' => $s->period,
                'group_mode' => $s->group_mode,
                'teacher' => $s->teacher?->name,
                'students_count' => $s->students_count,
                'groups_count' => $s->groups_count,
                'students_with_group' => User::query()
                    ->whereHas('enrolledSections', fn ($q) => $q->whereKey($s->id))
                    ->whereHas('groups', fn ($q) => $q->where('section_id', $s->id))
                    ->count(),
            ])->values();

        return response()->json(['data' => [
            'students' => User::where('role', User::ROLE_STUDENT)->count(),
            'teachers' => User::where('role', User::ROLE_TEACHER)->count(),
            'subjects' => Subject::count(),
            'sections' => $sections,
        ]]);
    }
}
