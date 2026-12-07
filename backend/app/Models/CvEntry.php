<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CvEntry extends Model
{
    public const TYPES = ['experience', 'course', 'project'];

    protected $fillable = [
        'user_id',
        'type',
        'title',
        'organization',
        'start_date',
        'end_date',
        'description',
        'url',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
