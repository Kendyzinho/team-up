<?php

namespace App\Services;

use App\Models\Section;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/** Reglas para que un estudiante forme grupos por su cuenta en una sección. */
class SectionRules
{
    public static function isEnrolled(Section $section, User $user): bool
    {
        return $section->students()->whereKey($user->id)->exists();
    }

    /** @throws ValidationException */
    public static function ensureCanSelfOrganize(Section $section, User $user, string $field): void
    {
        if (! self::isEnrolled($section, $user)) {
            throw ValidationException::withMessages([
                $field => ['No estás inscrito en esta sección.'],
            ]);
        }

        if ($section->isAssigned()) {
            throw ValidationException::withMessages([
                $field => ['En esta sección los grupos los arma el docente.'],
            ]);
        }
    }
}
