<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreSectionRequest;
use App\Http\Requests\Admin\UpdateSectionRequest;
use App\Http\Resources\SectionResource;
use App\Models\Section;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class SectionController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Section::query()
            ->with(['subject', 'teacher'])
            ->withCount('groups')
            ->orderBy('period', 'desc')
            ->orderBy('code');

        if ($request->filled('subject_id')) {
            $query->where('subject_id', $request->input('subject_id'));
        }

        return SectionResource::collection($query->get());
    }

    public function store(StoreSectionRequest $request): JsonResponse
    {
        $section = Section::create($request->validated());

        $section->load(['subject', 'teacher'])->loadCount('groups');

        return (new SectionResource($section))->response()->setStatusCode(201);
    }

    public function show(Section $section): SectionResource
    {
        $section->load(['subject', 'teacher'])->loadCount('groups');

        return new SectionResource($section);
    }

    public function update(UpdateSectionRequest $request, Section $section): SectionResource
    {
        $section->update($request->validated());

        $section->load(['subject', 'teacher'])->loadCount('groups');

        return new SectionResource($section);
    }

    public function destroy(Section $section): JsonResponse
    {
        if ($section->groups()->exists()) {
            throw ValidationException::withMessages([
                'section' => ['No puedes eliminar una sección que tiene grupos creados.'],
            ]);
        }

        $section->delete();

        return response()->json(['message' => 'Sección eliminada correctamente.']);
    }
}
