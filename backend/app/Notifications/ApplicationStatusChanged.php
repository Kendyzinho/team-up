<?php

namespace App\Notifications;

use App\Models\Application;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class ApplicationStatusChanged extends Notification
{
    use Queueable;

    public function __construct(public Application $application)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $application = $this->application->loadMissing('group');

        $accepted = $application->status === Application::STATUS_ACCEPTED;

        return [
            'type' => 'application_status_changed',
            'title' => $accepted ? 'Postulación aceptada' : 'Postulación rechazada',
            'message' => sprintf(
                'Tu postulación al grupo "%s" fue %s.',
                $application->group->name,
                $accepted ? 'aceptada' : 'rechazada',
            ),
            'application_id' => $application->id,
            'group_id' => $application->group_id,
            'group_name' => $application->group->name,
            'section_id' => $application->group->section_id,
            'status' => $application->status,
            'url' => '/app/groups/'.$application->group_id,
        ];
    }
}
