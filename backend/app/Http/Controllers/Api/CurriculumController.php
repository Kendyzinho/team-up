<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CurriculumController extends Controller
{
    /** Malla del estudiante con sus ramos aprobados y avance en créditos. */
    public function show(Request $request): JsonResponse
    {
        $approved = $request->user()->approvedSubjects()->pluck('subjects.id')->flip();
        // Ramos que cursa este semestre: los de sus secciones activas.
        $enrolled = $request->user()->enrolledSections()->where('is_active', true)->pluck('subject_id')->flip();
        $subjects = Subject::query()->whereNotNull('semester')->orderBy('semester')->orderBy('id')->get();

        $total = (int) $subjects->sum('credits');
        $done = (int) $subjects->filter(fn ($s) => $approved->has($s->id))->sum('credits');

        return response()->json([
            'semesters' => $subjects->groupBy('semester')->map(fn ($items, $number) => [
                'number' => (int) $number,
                'subjects' => $items->map(fn (Subject $s) => [
                    'id' => $s->id,
                    'code' => $s->code,
                    'name' => $s->name,
                    'credits' => $s->credits,
                    'area' => $s->area,
                    'approved' => $approved->has($s->id),
                    'enrolled' => ! $approved->has($s->id) && $enrolled->has($s->id),
                ])->values(),
            ])->values(),
            'approved_credits' => $done,
            'total_credits' => $total,
            'percent' => $total > 0 ? (int) round($done * 100 / $total) : 0,
        ]);
    }
}
