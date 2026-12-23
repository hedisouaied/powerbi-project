<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the Mission Control team: someone wrote through the website's contact form. */
class NewContactMessage extends Notification
{
    public function __construct(public string $from, public string $topic, public string $email) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Nouveau message du site : {$this->topic}")
            ->line("{$this->from} ({$this->email}) a écrit depuis le formulaire de contact.")
            ->action('Lire dans l\'administration', url('/admin/'));
    }
}
