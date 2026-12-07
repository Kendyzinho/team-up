<?php

namespace App\Services\Cv;

use App\Models\CvEntry;
use App\Models\Subject;
use App\Models\User;

/**
 * Junta los datos del currículum: perfil, avance, proyectos de la plataforma,
 * ramos aprobados por área y lo que el alumno agregó. Nunca incluye datos de
 * coevaluación.
 */
class CvBuilder
{
    public const AREAS = [
        'PS' => 'Programación y software',
        'DI' => 'Datos e IA',
        'RS' => 'Redes y sistemas',
        'GP' => 'Gestión y proyectos',
        'CB' => 'Ciencias básicas',
        'FG' => 'Formación general',
    ];

    public function build(User $user): array
    {
        $user->loadMissing(['profile', 'skills', 'approvedSubjects', 'groups.section.subject', 'cvEntries']);
        $total = (int) Subject::whereNotNull('semester')->sum('credits');
        $approved = (int) $user->approvedSubjects->sum('credits');
        $profile = $user->profile;

        return [
            'name' => $user->name,
            'email' => $user->email,
            'career' => $user->career,
            'progress' => [
                'approved_credits' => $approved,
                'total_credits' => $total,
                'percent' => $total > 0 ? (int) round($approved * 100 / $total) : 0,
            ],
            'summary' => $profile?->cv_summary,
            'skills' => $user->skills->pluck('name')->values()->all(),
            'links' => [
                'github_url' => $profile?->github_url,
                'linkedin_url' => $profile?->linkedin_url,
                'portfolio_url' => $profile?->portfolio_url,
            ],
            'projects' => $user->groups
                ->sortByDesc(fn ($g) => $g->section?->period)
                ->map(fn ($g) => [
                    'group' => $g->name,
                    'description' => $g->description,
                    'subject' => $g->section?->subject?->name,
                    'period' => $g->section?->period,
                    'role' => $g->pivot->role,
                ])->values()->all(),
            'education' => collect(self::AREAS)
                ->map(fn (string $label, string $code) => [
                    'area' => $label,
                    'subjects' => $user->approvedSubjects->where('area', $code)->sortBy('semester')->pluck('name')->values()->all(),
                ])
                ->filter(fn ($a) => $a['subjects'] !== [])
                ->values()->all(),
            'entries' => collect(CvEntry::TYPES)->mapWithKeys(fn (string $type) => [
                $type => $user->cvEntries->where('type', $type)->sortByDesc('start_date')
                    ->map(fn (CvEntry $e) => [
                        'id' => $e->id,
                        'type' => $e->type,
                        'title' => $e->title,
                        'organization' => $e->organization,
                        'start_date' => $e->start_date?->format('Y-m-d'),
                        'end_date' => $e->end_date?->format('Y-m-d'),
                        'description' => $e->description,
                        'url' => $e->url,
                    ])->values()->all(),
            ])->all(),
        ];
    }

    /** Datos para la IA, sin nombre, correo ni links personales. */
    public function forAi(array $cv): array
    {
        return [
            'career' => $cv['career'],
            'progress_percent' => $cv['progress']['percent'],
            'skills' => $cv['skills'],
            'projects' => array_map(fn ($p) => [
                'subject' => $p['subject'],
                'role' => $p['role'],
                'description' => $p['description'],
            ], $cv['projects']),
            'education' => array_map(fn ($a) => ['area' => $a['area'], 'subjects' => $a['subjects']], $cv['education']),
            'experience' => array_map(fn ($e) => ['title' => $e['title'], 'organization' => $e['organization'], 'description' => $e['description']], $cv['entries']['experience']),
            'courses' => array_map(fn ($e) => $e['title'], $cv['entries']['course']),
            'personal_projects' => array_map(fn ($e) => ['title' => $e['title'], 'description' => $e['description']], $cv['entries']['project']),
        ];
    }
}
