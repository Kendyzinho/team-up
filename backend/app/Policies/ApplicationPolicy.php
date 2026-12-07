<?php

namespace App\Policies;

use App\Models\Application;
use App\Models\User;

class ApplicationPolicy
{
    public function decide(User $user, Application $application): bool
    {
        $group = $application->group;

        return $user->isAdmin() || $group?->leader_id === $user->id;
    }

    public function view(User $user, Application $application): bool
    {
        $group = $application->group;

        if ($user->isAdmin() || $application->user_id === $user->id || $group?->leader_id === $user->id) {
            return true;
        }

        return $user->isTeacher() && $group?->section?->teacher_id === $user->id;
    }
}
