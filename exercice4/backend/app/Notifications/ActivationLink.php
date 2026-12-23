<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To a company administrator created by the Mission Control team: the activation link to choose a password. */
class ActivationLink extends Notification
{
    public function __construct(public string $companyName, public string $activationUrl) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Votre espace Mission Control est prêt')
            ->greeting('Bonjour,')
            ->line("L'espace de {$this->companyName} est créé et vous en êtes l'administrateur.")
            ->action('Choisir mon mot de passe', $this->activationUrl)
            ->line('Ce lien est valable 48 heures.')
            ->salutation("L'équipe Mission Control");
    }
}
