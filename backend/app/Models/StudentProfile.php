<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentProfile extends Model
{
    public const ROLES = ['lead', 'dev', 'design', 'docs', 'testing'];

    public const GOALS = ['pass', 'grade', 'learn'];

    public const DAYS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab'];

    public const SLOTS = ['m', 't', 'n'];

    protected $fillable = [
        'user_id',
        'preferred_role',
        'availability',
        'goal',
        'bio',
        'github_url',
        'linkedin_url',
        'portfolio_url',
        'cv_summary',
    ];

    protected function casts(): array
    {
        return [
            'availability' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
