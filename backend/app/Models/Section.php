<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Section extends Model
{
    use HasFactory;

    protected $fillable = [
        'subject_id',
        'teacher_id',
        'code',
        'period',
        'schedule',
        'room',
        'is_active',
        'group_mode',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function groups(): HasMany
    {
        return $this->hasMany(Group::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'section_student')->withTimestamps();
    }

    public function coevaluationRounds(): HasMany
    {
        return $this->hasMany(CoevaluationRound::class);
    }

    public function groupProposals(): HasMany
    {
        return $this->hasMany(GroupProposal::class);
    }

    public function isAssigned(): bool
    {
        return $this->group_mode === 'assigned';
    }
}
