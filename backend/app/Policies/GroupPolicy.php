<?php

namespace App\Policies;

use App\Models\Group;
use App\Models\User;

class GroupPolicy
{
    public function view(User $user, Group $group): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->isStudent();
    }

    public function update(User $user, Group $group): bool
    {
        return $user->isAdmin() || $group->leader_id === $user->id;
    }

    public function delete(User $user, Group $group): bool
    {
        return $user->isAdmin() || $group->leader_id === $user->id;
    }

    public function manageMembers(User $user, Group $group): bool
    {
        return $user->isAdmin() || $group->leader_id === $user->id;
    }

    public function viewApplications(User $user, Group $group): bool
    {
        if ($user->isAdmin() || $group->leader_id === $user->id) {
            return true;
        }

        return $user->isTeacher() && $group->section?->teacher_id === $user->id;
    }
}
