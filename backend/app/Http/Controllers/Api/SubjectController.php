<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SubjectResource;
use App\Models\Subject;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SubjectController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $subjects = Subject::query()
            ->where('is_active', true)
            ->with([
                'sections' => fn ($query) => $query
                    ->where('is_active', true)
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
