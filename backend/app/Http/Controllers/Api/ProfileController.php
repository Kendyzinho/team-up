<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateProfileRequest;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProfileController extends Controller
{
    private const FIELDS = [
        'preferred_role', 'availability', 'goal', 'bio',
        'github_url', 'linkedin_url', 'portfolio_url',
    ];

    public function skills(): JsonResponse
    {
        return response()->json(['data' => Skill::orderBy('name')->get(['id', 'name'])]);
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->present($request->user())]);
    }

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        DB::transaction(function () use ($user, $data) {
            $user->profile()->updateOrCreate(
                ['user_id' => $user->id],
                collect($data)->only(self::FIELDS)->all(),
            );
            $user->skills()->sync($data['skills']);
        });

        return response()->json(['data' => $this->present($user->fresh())]);
    }

    private function present(User $user): array
    {
        $profile = $user->profile;

        return [
            ...collect(self::FIELDS)->mapWithKeys(fn ($f) => [$f => $profile?->{$f}])->all(),
            'availability' => $profile?->availability ?? (object) [],
            'skills' => $user->skills()->orderBy('skills.id')->pluck('skills.id')->all(),
        ];
    }
}
