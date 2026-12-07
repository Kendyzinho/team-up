<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreSubjectRequest;
use App\Http\Requests\Admin\UpdateSubjectRequest;
use App\Http\Resources\SubjectResource;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class SubjectController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $subjects = Subject::query()
            ->withCount('sections')
            ->orderBy('name')
            ->get();

        return SubjectResource::collection($subjects);
    }

    public function store(StoreSubjectRequest $request): JsonResponse
    {
        $subject = Subject::create($request->validated());

        return (new SubjectResource($subject))->response()->setStatusCode(201);
    }

    public function show(Subject $subject): SubjectResource
    {
        $subject->load(['sections.teacher'])->loadCount('sections');

        return new SubjectResource($subject);
    }

    public function update(UpdateSubjectRequest $request, Subject $subject): SubjectResource
    {
        $subject->update($request->validated());

        return new SubjectResource($subject->loadCount('sections'));
    }

    public function destroy(Subject $subject): JsonResponse
    {
        if ($subject->sections()->exists()) {
            throw ValidationException::withMessages([
                'subject' => ['No puedes eliminar una asignatura que tiene secciones asociadas.'],
            ]);
        }

        $subject->delete();

        return response()->json(['message' => 'Asignatura eliminada correctamente.']);
    }
}
