<?php

namespace App\Services\Grouping;

use App\Models\Subject;
use App\Models\User;
use App\Services\EngagementIndex;
use Illuminate\Support\Collection;

/**
 * Convierte alumnos en perfiles anónimos (A1, A2...) para la IA. El mapa de
 * código a usuario queda solo en el servidor.
 */
class ProfilePayload
{
    public function __construct(private EngagementIndex $engagement)
    {
    }

    /**
     * @param  Collection<int, User>  $students
     * @return array{codes: array<string, int>, profiles: list<array<string, mixed>>}
     */
    public function build(Collection $students): array
    {
        $students->loadMissing(['profile', 'skills', 'approvedSubjects']);
        $engagement = $this->engagement->forMany($students);
        $totalCredits = max(1, (int) Subject::whereNotNull('semester')->sum('credits'));

        $codes = [];
        $profiles = [];
        foreach ($students->values() as $i => $student) {
            $code = 'A'.($i + 1);
            $codes[$code] = $student->id;
            $profile = $student->profile;
            $profiles[] = [
                'code' => $code,
                'skills' => $student->skills->pluck('name')->values()->all(),
                'preferred_role' => $profile?->preferred_role,
                'availability' => $profile?->availability ?? [],
                'goal' => $profile?->goal,
                'about' => $profile?->bio,
                'engagement' => $engagement[$student->id]['level'],
                'progress_percent' => (int) round($student->approvedSubjects->sum('credits') * 100 / $totalCredits),
            ];
        }

        return ['codes' => $codes, 'profiles' => $profiles];
    }
}
