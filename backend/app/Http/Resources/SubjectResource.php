<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SubjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'description' => $this->description,
            'credits' => $this->credits,
            'is_active' => $this->is_active,
            'sections_count' => $this->whenCounted('sections'),
            'sections' => SectionResource::collection($this->whenLoaded('sections')),
        ];
    }
}
