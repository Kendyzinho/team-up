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
        'participants',
        'closed_at',
        'ai_reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'closes_at' => 'datetime',
            'participants' => 'array',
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

    /**
     * Foto de quiénes deben responder: integrantes de grupos con al menos un
     * compañero, con cuántas evaluaciones les toca hacer.
     *
     * @return list<array{user_id: int, group_id: int, group: string, expected: int}>
     */
    public static function snapshot(Section $section): array
    {
        $rows = [];
        foreach ($section->groups()->with('members')->get() as $group) {
            $size = $group->members->count();
            if ($size < 2) {
                continue;
            }
            foreach ($group->members as $member) {
                $rows[] = ['user_id' => $member->user_id, 'group_id' => $group->id, 'group' => $group->name, 'expected' => $size - 1];
            }
        }

        return $rows;
    }

    /**
     * Quiénes debían responder. Las coevaluaciones anteriores a la foto se
     * reconstruyen con quienes aparecen en sus evaluaciones (nunca con los grupos
     * de hoy, que pueden haber cambiado).
     *
     * @return list<array{user_id: int, group_id: ?int, group: ?string, expected: int}>
     */
    public function participantRows(): array
    {
        if ($this->participants !== null) {
            return $this->participants;
        }

        $byGroup = [];
        foreach ($this->evaluations()->with('group:id,name')->get() as $e) {
            // El grupo puede haberse eliminado: se agrupa por el nombre guardado en la evaluación.
            $key = $e->group_id ?? 'n:'.$e->group_name;
            $byGroup[$key]['id'] = $e->group_id;
            $byGroup[$key]['name'] = $e->group_name ?? $e->group?->name;
            $byGroup[$key]['users'][$e->evaluator_id] = true;
            $byGroup[$key]['users'][$e->evaluated_id] = true;
        }

        $rows = [];
        foreach ($byGroup as $g) {
            $size = count($g['users']);
            foreach (array_keys($g['users']) as $userId) {
                $rows[] = ['user_id' => $userId, 'group_id' => $g['id'], 'group' => $g['name'], 'expected' => $size - 1];
            }
        }

        return $rows;
    }

    public function isOpen(): bool
    {
        return $this->closed_at === null && $this->closes_at->isFuture();
    }
}
