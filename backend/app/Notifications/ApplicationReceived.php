<?php

namespace App\Notifications;

use App\Models\Application;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class ApplicationReceived extends Notification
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
        $application = $this->application->loadMissing(['user', 'group.section.subject']);

        return [
            'type' => 'application_received',
            'title' => 'Nueva postulación recibida',
            'message' => sprintf(
                '%s postuló a tu grupo "%s".',
                $application->user->name,
                $application->group->name,
            ),
            'application_id' => $application->id,
            'group_id' => $application->group_id,
            'group_name' => $application->group->name,
            'section_id' => $application->group->section_id,
            'applicant_name' => $application->user->name,
            'url' => '/app/groups/'.$application->group_id.'?tab=applications',
        ];
    }
}
