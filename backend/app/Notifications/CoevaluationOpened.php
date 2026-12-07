<?php

namespace App\Notifications;

use App\Models\CoevaluationRound;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CoevaluationOpened extends Notification
{
    use Queueable;

    public function __construct(public CoevaluationRound $round)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $round = $this->round->loadMissing('section.subject');

        return [
            'type' => 'coevaluation_opened',
            'title' => 'Coevaluación abierta',
            'message' => sprintf(
                'Evalúa a tus compañeros de %s antes del %s.',
                $round->section->subject->name,
                $round->closes_at->format('d-m-Y'),
            ),
            'round_id' => $round->id,
            'url' => '/app/coevaluation',
        ];
    }
}
