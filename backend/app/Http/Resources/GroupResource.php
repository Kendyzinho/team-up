<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GroupResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $membersCount = $this->members_count ?? $this->members->count();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'max_members' => $this->max_members,
            'status' => $this->status,
            'members_count' => $membersCount,
            'available_slots' => max(0, $this->max_members - $membersCount),
            'is_full' => $membersCount >= $this->max_members,
            'leader' => new UserResource($this->whenLoaded('leader')),
            'section' => new SectionResource($this->whenLoaded('section')),
            'members' => GroupMemberResource::collection($this->whenLoaded('members')),
            'applications_count' => $this->whenCounted('applications'),
            'created_at' => $this->created_at,
        ];
    }
}
