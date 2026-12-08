<?php

namespace App\Notifications;

use App\Models\Group;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

/** El docente asignó, movió o sacó al alumno de un grupo (o lo eliminó: entonces no hay grupo). */
class GroupAssigned extends Notification
{
    use Queueable;

    public function __construct(public ?Group $group, public string $message)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'group_assigned',
            'title' => 'Cambio en tu grupo',
            'message' => $this->message,
            'group_id' => $this->group?->id,
            'group_name' => $this->group?->name,
            'url' => $this->group ? '/app/groups/'.$this->group->id : '/app',
        ];
    }
}
