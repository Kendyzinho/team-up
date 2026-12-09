<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PeerEvaluation extends Model
{
    protected $fillable = [
        'round_id',
        'group_id',
        'group_name',
        'evaluator_id',
        'evaluated_id',
        'contribution',
        'deadlines',
        'communication',
        'comment',
        'ai_flag',
        'annulled_at',
        'annulled_by',
    ];

    protected function casts(): array
    {
        return [
            'contribution' => 'integer',
            'deadlines' => 'integer',
            'communication' => 'integer',
            'annulled_at' => 'datetime',
        ];
    }

    /** Nota de la evaluación: promedio de los tres aspectos. */
    public function getScoreAttribute(): float
    {
        return round(($this->contribution + $this->deadlines + $this->communication) / 3, 2);
    }

    public function round(): BelongsTo
    {
        return $this->belongsTo(CoevaluationRound::class, 'round_id');
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class);
    }

    public function evaluator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluator_id');
    }

    public function evaluated(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluated_id');
    }
}
