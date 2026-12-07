<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CoevaluationRound extends Model
{
    protected $fillable = [
        'section_id',
        'opened_by',
        'closes_at',
        'closed_at',
        'ai_reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'closes_at' => 'datetime',
            'closed_at' => 'datetime',
            'ai_reviewed_at' => 'datetime',
        ];
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function evaluations(): HasMany
    {
        return $this->hasMany(PeerEvaluation::class, 'round_id');
    }

    public function isOpen(): bool
    {
        return $this->closed_at === null && $this->closes_at->isFuture();
    }
}
