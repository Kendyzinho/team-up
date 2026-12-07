<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SectionResource;
use App\Models\Section;

class SectionController extends Controller
{
    public function show(Section $section): SectionResource
    {
        $section->load(['subject', 'teacher'])
            ->loadCount('groups');

        $section->load([
            'groups' => fn ($query) => $query
                ->with(['leader'])
                ->withCount('members')
                ->orderBy('name'),
        ]);

        return new SectionResource($section);
    }
}
