<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SubjectResource;
use App\Models\Subject;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SubjectController extends Controller
{
    /**
     * Catálogo con secciones activas. Un estudiante ve solo las secciones en
     * las que está inscrito; nadie ve ramos sin secciones activas.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user('sanctum');
        $sections = fn ($query) => $query
            ->where('is_active', true)
            ->when($user?->isStudent(), fn ($q) => $q->whereHas('students', fn ($s) => $s->whereKey($user->id)));

        $subjects = Subject::query()
            ->where('is_active', true)
            ->whereHas('sections', $sections)
            ->with([
                'sections' => fn ($query) => $sections($query)
                    ->with('teacher')
                    ->withCount('groups')
                    ->orderBy('code'),
            ])
            ->orderBy('name')
            ->get();

        return SubjectResource::collection($subjects);
    }

    public function show(Subject $subject): SubjectResource
    {
        $subject->load([
            'sections' => fn ($query) => $query
                ->where('is_active', true)
                ->with('teacher')
                ->withCount('groups')
                ->orderBy('code'),
        ]);

        return new SubjectResource($subject);
    }
}
