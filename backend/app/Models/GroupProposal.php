<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GroupProposal extends Model
{
    protected $fillable = [
        'section_id',
        'created_by',
        'group_size',
        'payload',
        'source',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'group_size' => 'integer',
        ];
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }
}
