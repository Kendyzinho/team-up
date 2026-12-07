<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use App\Services\EngagementIndex;
use App\Services\SectionRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Inscritos de la sección con su grupo, perfil e índice (solo docente/admin). */
class RosterController extends Controller
{
    public function index(Request $request, Section $section, EngagementIndex $engagement): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());

        $students = $section->students()
            ->with(['profile', 'skills', 'approvedSubjects', 'groups' => fn ($q) => $q->where('section_id', $section->id)])
            ->orderBy('name')
            ->get();
        $index = $engagement->forMany($students);
        $total = max(1, (int) Subject::whereNotNull('semester')->sum('credits'));

        return response()->json([
            'data' => $students->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'group' => $u->groups->first()?->only(['id', 'name']),
                'engagement' => $index[$u->id],
                'skills' => $u->skills->pluck('name')->values(),
                'preferred_role' => $u->profile?->preferred_role,
                'goal' => $u->profile?->goal,
                'availability' => $u->profile?->availability ?? (object) [],
                'bio' => $u->profile?->bio,
                'progress_percent' => (int) round($u->approvedSubjects->sum('credits') * 100 / $total),
            ])->values(),
        ]);
    }

    public function mode(Request $request, Section $section): JsonResponse
    {
        SectionRules::ensureTeaches($section, $request->user());
        $data = $request->validate(['group_mode' => ['required', Rule::in(['free', 'assigned'])]]);

        $section->update($data);

        return response()->json(['data' => ['id' => $section->id, 'group_mode' => $section->group_mode]]);
    }
}
