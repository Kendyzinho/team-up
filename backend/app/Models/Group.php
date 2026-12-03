<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Group extends Model
{
    use HasFactory;

    protected $fillable = [
        'section_id',
        'leader_id',
        'name',
        'description',
        'max_members',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'max_members' => 'integer',
        ];
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function leader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'leader_id');
    }

    public function members(): HasMany
    {
        return $this->hasMany(GroupMember::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function students()
    {
        return $this->belongsToMany(User::class, 'group_members')
            ->withPivot(['role', 'joined_at'])
            ->withTimestamps();
    }

    public function isFull(): bool
    {
        $count = $this->members_count ?? $this->members()->count();

        return $count >= $this->max_members;
    }

    public function availableSlots(): int
    {
        $count = $this->members_count ?? $this->members()->count();

        return max(0, $this->max_members - $count);
    }
}
