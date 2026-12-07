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

    /** El docente de la sección o un admin; si no, 403. */
    public static function ensureTeaches(Section $section, User $user): void
    {
        abort_unless(
            $user->isAdmin() || $section->teacher_id === $user->id,
            403,
            'No tienes acceso a esta sección.',
        );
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
