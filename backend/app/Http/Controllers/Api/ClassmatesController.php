<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Section;
use App\Models\User;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClassmatesController extends Controller
{
    /**
     * Compañeros inscritos que aún no tienen grupo. Solo datos públicos:
     * nunca disponibilidad, meta, texto libre ni índice de compromiso.
     */
    public function index(Request $request, Section $section): JsonResponse
    {
        $me = $request->user();

        abort_unless(SectionRules::isEnrolled($section, $me), 403, 'No estás inscrito en esta sección.');
        abort_if($section->isAssigned(), 409, 'En esta sección los grupos los arma el docente.');

        $classmates = $section->students()
            ->whereKeyNot($me->id)
            ->whereDoesntHave('groups', fn ($q) => $q->where('section_id', $section->id))
            ->when($request->integer('skill'), fn ($q, $skill) => $q->whereHas('skills', fn ($s) => $s->whereKey($skill)))
            ->when($request->string('role')->toString(), fn ($q, $role) => $q->whereHas('profile', fn ($p) => $p->where('preferred_role', $role)))
            ->with(['skills', 'profile', 'groups.section.subject'])
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $classmates->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'skills' => $u->skills->pluck('name')->values(),
                'preferred_role' => $u->profile?->preferred_role,
                'past_projects' => $u->groups
                    ->filter(fn ($g) => $g->section_id !== $section->id)
                    ->map(fn ($g) => [
                        'group' => $g->name,
                        'subject' => $g->section?->subject?->name,
                        'period' => $g->section?->period,
                    ])->values(),
            ])->values(),
        ]);
    }
}
