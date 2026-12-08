<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'period' => $this->period,
            'schedule' => $this->schedule,
            'room' => $this->room,
            'is_active' => $this->is_active,
            'group_mode' => $this->group_mode,
            'subject' => new SubjectResource($this->whenLoaded('subject')),
            'teacher' => new UserResource($this->whenLoaded('teacher')),
            'groups_count' => $this->whenCounted('groups'),
            'students_count' => $this->whenCounted('students'),
            'groups' => GroupResource::collection($this->whenLoaded('groups')),
        ];
    }
}
